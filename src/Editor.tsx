import { useEffect, useRef, useState } from "react";
import {
  countColumn,
  EditorSelection,
  EditorState,
  Prec,
  StateEffect,
  StateField,
  RangeSet,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  ViewPlugin,
  type DecorationSet,
  GutterMarker,
  gutter,
} from "@codemirror/view";
import { indentLess, indentMore } from "@codemirror/commands";
import {
  linter,
  lintGutter,
  lintKeymap,
  openLintPanel,
} from "@codemirror/lint";
import { basicSetup } from "codemirror";
import { cpp } from "@codemirror/lang-cpp";
import {
  HighlightStyle,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";
import type { SourceDiagnostic } from "./engine/diagnostics";
import { cppCompletion } from "./completion";
import { autocompletion } from "@codemirror/autocomplete";
const breakpointEffect = StateEffect.define<number[]>();
class BreakpointMarker extends GutterMarker {
  toDOM() {
    const span = document.createElement("span");
    span.textContent = "●";
    span.className = "breakpoint-dot";
    return span;
  }
}
const breakpointMarker = new BreakpointMarker();
const breakpointField = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const effect of tr.effects)
      if (effect.is(breakpointEffect)) {
        value = RangeSet.of(
          effect.value
            .filter((n) => n > 0 && n <= tr.state.doc.lines)
            .sort((a, b) => a - b)
            .map((n) => breakpointMarker.range(tr.state.doc.line(n).from)),
        );
      }
    return value;
  },
});
const tokenStyle = HighlightStyle.define([
  { tag: tags.keyword, class: "cv-token-keyword" },
  { tag: tags.standard(tags.typeName), class: "cv-token-keyword" },
  { tag: tags.typeName, class: "cv-token-type" },
  { tag: [tags.string, tags.character], class: "cv-token-string" },
  { tag: tags.number, class: "cv-token-number" },
  { tag: tags.bool, class: "cv-token-keyword" },
  { tag: [tags.controlKeyword, tags.moduleKeyword], class: "cv-token-control" },
  { tag: tags.variableName, class: "cv-token-variable" },
  { tag: tags.comment, class: "cv-token-comment" },
  { tag: tags.function(tags.variableName), class: "cv-token-function" },
  { tag: tags.meta, class: "cv-token-meta" },
  { tag: [tags.paren, tags.brace], class: "cv-token-bracket" },
  { tag: tags.squareBracket, class: "cv-token-square" },
]);
function insertIndent(view: EditorView) {
  if (view.state.selection.ranges.some((r) => !r.empty))
    return indentMore(view);
  const { state } = view;
  view.dispatch({
    ...state.changeByRange((range) => {
      const line = state.doc.lineAt(range.head);
      const width =
        4 - (countColumn(state.sliceDoc(line.from, range.head), 4) % 4);
      return {
        changes: { from: range.head, insert: " ".repeat(width) },
        range: EditorSelection.cursor(range.head + width),
      };
    }),
    scrollIntoView: true,
    userEvent: "input.indent",
  });
  return true;
}
function guides(view: EditorView) {
  const ranges = [];
  for (const visible of view.visibleRanges) {
    for (let at = visible.from; at <= visible.to;) {
      const line = view.state.doc.lineAt(at),
        leading = line.text.match(/^[ \t]+/)?.[0] ?? "";
      let column = 0;
      for (let i = 0; i < leading.length; i++) {
        if (column % 4 === 0)
          ranges.push(
            Decoration.mark({ class: "cm-indent-guide" }).range(
              line.from + i,
              line.from + i + 1,
            ),
          );
        column += leading[i] === "\t" ? 4 - (column % 4) : 1;
      }
      at = line.to + 1;
    }
  }
  return Decoration.set(ranges, true);
}
const indentGuides = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = guides(view);
    }
    update(update: import("@codemirror/view").ViewUpdate) {
      if (update.docChanged || update.viewportChanged)
        this.decorations = guides(update.view);
    }
  },
  { decorations: (value) => value.decorations },
);
const highlight = StateEffect.define<{ line: number; error: boolean }>();
const activeLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const effect of tr.effects)
      if (effect.is(highlight)) {
        const n = effect.value.line;
        value =
          n > 0 && n <= tr.state.doc.lines
            ? Decoration.set([
                Decoration.line({
                  class: effect.value.error
                    ? "cv-error-line"
                    : "cv-executing-line",
                }).range(tr.state.doc.line(n).from),
              ])
            : Decoration.none;
      }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});
export function CodeEditor({
  code,
  onChange,
  line,
  errorLine,
  onDiagnostics,
  onCursorChange,
  breakpoints = [],
  onBreakpointToggle,
}: {
  code: string;
  onChange: (code: string) => void;
  line: number;
  errorLine?: number;
  onDiagnostics?: (issues: SourceDiagnostic[]) => void;
  onCursorChange?: (position: { line: number; column: number }) => void;
  breakpoints?: number[];
  onBreakpointToggle?: (line: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    callback = useRef(onChange),
    diagnosticsCallback = useRef(onDiagnostics),
    cursorCallback = useRef(onCursorChange),
    breakpointCallback = useRef(onBreakpointToggle);
  const [issues, setIssues] = useState<SourceDiagnostic[]>([]);
  const [checking, setChecking] = useState(true);
  callback.current = onChange;
  diagnosticsCallback.current = onDiagnostics;
  cursorCallback.current = onCursorChange;
  breakpointCallback.current = onBreakpointToggle;
  useEffect(() => {
    if (!host.current) return;
    let active = true,
      analysisWorker: Worker | null = null,
      finishPending: ((diagnostics: SourceDiagnostic[]) => void) | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const cancelAnalysis = () => {
      analysisWorker?.terminate();
      analysisWorker = null;
      clearTimeout(watchdog);
      finishPending?.([]);
      finishPending = undefined;
    };
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code,
        extensions: [
          basicSetup,
          autocompletion({ override: [cppCompletion] }),
          breakpointField,
          gutter({
            class: "cv-breakpoint-gutter",
            markers: (view) => view.state.field(breakpointField),
            initialSpacer: () => breakpointMarker,
            domEventHandlers: {
              mousedown: (view, line) => {
                breakpointCallback.current?.(
                  view.state.doc.lineAt(line.from).number,
                );
                return true;
              },
            },
          }),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          Prec.highest(
            keymap.of([
              { key: "Tab", run: insertIndent },
              {
                key: "Escape",
                run: (view) => {
                  view.setTabFocusMode(2000);
                  return false;
                },
              },
              {
                key: "Shift-Tab",
                run: (view) => {
                  indentLess(view);
                  return true;
                },
              },
            ]),
          ),
          keymap.of(lintKeymap),
          cpp(),
          syntaxHighlighting(tokenStyle),
          activeLine,
          indentGuides,
          EditorView.contentAttributes.of({
            "aria-label": "Mã nguồn C++",
            "aria-description":
              "Tab chèn dấu cách đến cột thụt lề kế tiếp; Shift+Tab lùi lề. Nhấn Escape rồi Tab để chuyển ra ngoài editor.",
          }),
          lintGutter(),
          linter(
            async (current) => {
              cancelAnalysis();
              const source = current.state.doc.toString();
              const diagnostics = await new Promise<SourceDiagnostic[]>(
                (resolve) => {
                  finishPending = resolve;
                  const w = new Worker(
                    new URL("./engine/diagnostics.worker.ts", import.meta.url),
                    { type: "module" },
                  );
                  analysisWorker = w;
                  let taskTimer: ReturnType<typeof setTimeout>;
                  const finish = (ds: SourceDiagnostic[]) => {
                    clearTimeout(taskTimer);
                    w.terminate();
                    if (analysisWorker === w) {
                      analysisWorker = null;
                      finishPending = undefined;
                    }
                    resolve(ds);
                  };
                  w.onmessage = (
                    event: MessageEvent<{ diagnostics: SourceDiagnostic[] }>,
                  ) => finish(event.data.diagnostics);
                  w.onerror = () =>
                    finish([
                      {
                        from: 0,
                        to: 0,
                        line: 1,
                        column: 1,
                        severity: "warning",
                        message:
                          "Kiểm tra trực tiếp chưa sẵn sàng. Hãy tải lại trang.",
                      },
                    ]);
                  watchdog = taskTimer = setTimeout(
                    () =>
                      finish([
                        {
                          from: 0,
                          to: 0,
                          line: 1,
                          column: 1,
                          severity: "warning",
                          message:
                            "Đã dừng phân tích quá lâu; hãy giảm kích thước code.",
                        },
                      ]),
                    3000,
                  );
                  w.postMessage({ id: 0, code: source });
                },
              );
              if (!active || current.state.doc.toString() !== source) return [];
              setIssues(diagnostics);
              setChecking(false);
              diagnosticsCallback.current?.(diagnostics);
              return diagnostics.map((d) => ({ ...d, source: "C++ MVP" }));
            },
            { delay: 220 },
          ),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              callback.current(u.state.doc.toString());
              setIssues([]);
              setChecking(true);
              diagnosticsCallback.current?.([]);
            }
            if (u.docChanged || u.selectionSet) {
              const head = u.state.selection.main.head,
                line = u.state.doc.lineAt(head);
              cursorCallback.current?.({
                line: line.number,
                column: countColumn(u.state.sliceDoc(line.from, head), 4) + 1,
              });
            }
          }),
          EditorView.theme(
            {
              "&": { height: "100%", backgroundColor: "transparent" },
              ".cm-scroller": {
                fontFamily:
                  'Consolas, "Cascadia Code", "Courier New", monospace',
                fontSize: "16px",
                lineHeight: "1.65",
              },
              ".cm-content": { padding: "16px 0" },
              ".cm-gutters": {
                background: "transparent",
                border: "none",
                color: "#858585",
              },
              ".cm-activeLineGutter": {
                background: "var(--editor-line)",
                color: "var(--text)",
              },
              ".cm-activeLine": { background: "var(--editor-line)" },
              ".cm-cursor": { borderLeftColor: "var(--text)" },
              ".cm-selectionBackground": {
                background: "var(--editor-selection) !important",
              },
              ".cm-focused": { outline: "none" },
              ".cm-lineNumbers .cm-gutterElement": { padding: "0 16px 0 12px" },
              ".cm-search": { fontSize: "12px" },
            },
            { dark: true },
          ),
        ],
      }),
    });
    view.current = editor;
    return () => {
      active = false;
      cancelAnalysis();
      editor.destroy();
      view.current = null;
    };
    // The editor is created once; subsequent documents are synchronized below.
  }, []);
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== code)
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: code },
      });
  }, [code]);
  useEffect(() => {
    view.current?.dispatch({ effects: breakpointEffect.of(breakpoints) });
  }, [breakpoints, code]);
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const target = errorLine ?? line;
    editor.dispatch({
      effects: [
        highlight.of({ line: target, error: !!errorLine }),
        ...(target > 0 && target <= editor.state.doc.lines
          ? [
              EditorView.scrollIntoView(editor.state.doc.line(target).from, {
                y: "nearest",
              }),
            ]
          : []),
      ],
    });
  }, [line, errorLine]);
  const first = issues.find((d) => d.severity === "error") ?? issues[0];
  return (
    <div className="editor-shell">
      <div className="editor" ref={host} aria-label="Trình soạn thảo C++" />
      <button
        className={`editor-diagnostics ${checking ? "checking" : (first?.severity ?? "clean")}`}
        aria-label={first ? "Xem lỗi trong code" : "Trạng thái kiểm tra code"}
        disabled={!first}
        onClick={() => {
          if (view.current) openLintPanel(view.current);
        }}
        title={
          first
            ? `${first.message} Nhấn để xem danh sách; F8 chuyển tới lỗi tiếp theo.`
            : "Kiểm tra cú pháp và tên biến/hàm trong phạm vi C++ MVP; không thực thi chương trình."
        }
      >
        <span aria-hidden="true">{checking ? "…" : first ? "●" : "✓"}</span>
        <span className="diagnostic-message">
          {checking
            ? "Đang kiểm tra code…"
            : first
              ? `Dòng ${first.line}: ${first.message}`
              : "Kiểm tra trực tiếp · C++ MVP"}
        </span>
        {first && <span className="diagnostic-count">{issues.length}</span>}
      </button>
    </div>
  );
}
