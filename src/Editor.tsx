import { useEffect, useRef } from "react";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
const tokenStyle = HighlightStyle.define([
  { tag: tags.keyword, class: "cv-token-keyword" },
  { tag: tags.typeName, class: "cv-token-type" },
  { tag: [tags.string, tags.character], class: "cv-token-string" },
  { tag: [tags.number, tags.bool], class: "cv-token-number" },
  { tag: tags.comment, class: "cv-token-comment" },
  { tag: tags.function(tags.variableName), class: "cv-token-function" },
  { tag: tags.meta, class: "cv-token-meta" },
]);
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
}: {
  code: string;
  onChange: (code: string) => void;
  line: number;
  errorLine?: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code,
        extensions: [
          basicSetup,
          cpp(),
          syntaxHighlighting(tokenStyle),
          activeLine,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) callback.current(u.state.doc.toString());
          }),
          EditorView.theme(
            {
              "&": { height: "100%", backgroundColor: "transparent" },
              ".cm-scroller": {
                fontFamily: 'Consolas, "Courier New", monospace',
                fontSize: "13px",
                lineHeight: "1.9",
              },
              ".cm-content": { padding: "16px 0" },
              ".cm-gutters": {
                background: "transparent",
                border: "none",
                color: "#656c80",
              },
              ".cm-activeLineGutter": { background: "#8571f41a" },
              ".cm-activeLine": { background: "transparent" },
              ".cm-cursor": { borderLeftColor: "#aa98ff" },
              ".cm-selectionBackground": { background: "#8571f433 !important" },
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
  return <div className="editor" ref={host} aria-label="Trình soạn thảo C++" />;
}
