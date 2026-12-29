import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  lazy,
  Suspense,
  type CSSProperties,
} from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  BookOpen,
  Braces,
  Check,
  ChevronDown,
  CircleHelp,
  Code2,
  Copy,
  Database,
  Download,
  FileCode2,
  FolderOpen,
  Github,
  Layers,
  Lightbulb,
  Maximize2,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  SkipBack,
  SkipForward,
  Square,
  Sun,
  Terminal,
  Trash2,
  Upload,
  X,
  Zap,
  Sparkles,
} from "lucide-react";
import { CodeEditor } from "./Editor";
import { examples } from "./examples";
import { ContainerView } from "./ContainerView";
import { LibraryReference } from "./LibraryReference";
import { Debugger } from "./Debugger";
import { hitsBreakpoint } from "./debug";
import { Toolbox } from "./Toolbox";
import { Modal } from "./Modal";
import { SiteUpdateNotice } from "./SiteUpdateNotice";
import { siteUpdates } from "./site-updates";
import { RecoveryPanel, downloadText } from "./RecoveryPanel";
import {
  readLocal as read,
  writeLocal as write,
  type Draft,
} from "./workspace";
import { keepRevision } from "./archive";
import { useDraftPersistence } from "./useDraftPersistence";
import { expandResult, type WorkerResult } from "./engine/trace";
import { displayValue } from "./display";
import { CollectionView } from "./CollectionView";
import { StructureInspector } from "./StructureInspector";
import type { RunResult, TraceStep, Variable } from "./engine/types";
import type { SourceDiagnostic } from "./engine/diagnostics";
const Assistant = lazy(() => import("./ai/Assistant"));
type Saved = {
  id: string;
  name: string;
  code: string;
  input: string;
  date: string;
};
const format = displayValue;
const stored = read<Draft | null>("cv-draft", null);
const initial = examples.find((e) => e.id === stored?.example) ?? examples[0];
export default function App() {
  const updating = useSyncExternalStore(
    siteUpdates.subscribe,
    siteUpdates.snapshot,
  ).updating;
  const [aiOpen, setAiOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SourceDiagnostic[]>([]),
    [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [code, setCode] = useState(stored?.code ?? initial.code),
    [input, setInput] = useState(stored?.input ?? initial.input),
    [exampleId, setExampleId] = useState(initial.id);
  const [result, setResult] = useState<RunResult | null>(null),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [busy, setBusy] = useState(false),
    [speed, setSpeed] = useState(2);
  const [theme, setTheme] = useState(() => read("cv-theme", "dark")),
    [tab, setTab] = useState("variables"),
    [modal, setModal] = useState<
      "library" | "reference" | "saved" | "help" | "tools" | null
    >(null),
    [search, setSearch] = useState("");
  const [saved, setSaved] = useState<Saved[]>(() => read("cv-saved", [])),
    [saveName, setSaveName] = useState(""),
    [notice, setNotice] = useState(""),
    [split, setSplit] = useState(47),
    [consoleOpen, setConsoleOpen] = useState(true),
    [viewMode, setViewMode] = useState("bars");
  const [selectedData, setSelectedData] = useState("");
  const [breakpoints, setBreakpoints] = useState<number[]>([]);
  const persistence = useDraftPersistence(
    { code, input, example: exampleId },
    stored?.revision,
  );
  const opening = useRef(false);
  const [openingDocument, setOpeningDocument] = useState(false);
  const modalRef = useRef(modal);
  modalRef.current = modal;
  const worker = useRef<Worker | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    fileInput = useRef<HTMLInputElement>(null),
    workspace = useRef<HTMLDivElement>(null),
    runRef = useRef<() => void>(() => {});
  const example = examples.find((e) => e.id === exampleId) ?? examples[0],
    steps = result?.steps ?? [],
    step = steps[index];
  const arrays = step?.variables.filter((v) => Array.isArray(v.value)) ?? [],
    scalars = step?.variables.filter((v) => !Array.isArray(v.value)) ?? [];
  const activeData =
    arrays.find((v) => v.id === selectedData)?.id ?? arrays[0]?.id;
  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    if (timer.current) clearTimeout(timer.current);
    setBusy(false);
    setPlaying(false);
  }, []);
  const execute = useCallback(
    (source: string, stdin: string, autoplay = true) => {
      stop();
      setResult(null);
      setIndex(0);
      setBusy(true);
      const w = new Worker(new URL("./engine/worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onmessage = (e: MessageEvent<WorkerResult>) => {
        if (worker.current !== w) return;
        let data: RunResult;
        try {
          data = expandResult(e.data);
        } catch {
          stop();
          setResult({
            steps: [],
            duration: 0,
            error: {
              line: 1,
              column: 1,
              message:
                "Không đọc được lịch sử thực thi. Hãy tải lại trang rồi chạy lại.",
            },
          });
          return;
        }
        setResult(data);
        setIndex(0);
        setBusy(false);
        setPlaying(autoplay && data.steps.length > 1);
        w.terminate();
        worker.current = null;
        if (timer.current) clearTimeout(timer.current);
      };
      w.onerror = () => {
        stop();
        setResult({
          steps: [],
          duration: 0,
          error: {
            line: 1,
            column: 1,
            message:
              "Worker không thể khởi động. Hãy tải lại trang rồi thử lại.",
          },
        });
      };
      timer.current = setTimeout(() => {
        if (worker.current === w) {
          stop();
          setResult({
            steps: [],
            duration: 6000,
            error: {
              line: 1,
              column: 1,
              message: "Đã hủy worker sau 6 giây để bảo vệ giao diện.",
            },
          });
        }
      }, 6000);
      w.postMessage({ code: source, input: stdin });
    },
    [stop],
  );
  runRef.current = () => {
    if (!opening.current) execute(code, input);
  };
  useEffect(() => {
    execute(
      stored?.code ?? initial.code,
      stored?.input ?? initial.input,
      false,
    );
    return stop;
  }, [execute, stop]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () =>
        setIndex((i) => {
          if (i >= steps.length - 1) {
            setPlaying(false);
            return i;
          }
          if (hitsBreakpoint(steps[i], steps[i + 1], breakpoints))
            setPlaying(false);
          return i + 1;
        }),
      1000 / speed,
    );
    return () => clearInterval(id);
  }, [playing, speed, steps, breakpoints]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    write("cv-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!modalRef.current && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runRef.current();
      }
      if (e.key === "Escape") setModal(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const edit = (value: string) => {
    if (value !== code) setBreakpoints([]);
    setCode(value);
    if (value !== code) {
      stop();
      setResult(null);
      setIndex(0);
    }
  };
  const preserveCurrent = async () => {
    const currentSaved = read<Saved[]>("cv-saved", []);
    let preserved = currentSaved.some(
      (s) => s.code === code && s.input === input,
    );
    if (!preserved && (code !== example.code || input !== example.input)) {
      const list = [
        {
          id: crypto.randomUUID(),
          name: `Bản nháp · ${example.name}`,
          code,
          input,
          date: new Date().toLocaleString("vi-VN"),
        },
        ...currentSaved,
      ];
      if (write("cv-saved", list)) {
        setSaved(list);
        preserved = true;
      }
    }
    try {
      await keepRevision(
        { code, input, example: exampleId },
        "Trước khi mở code khác",
      );
      preserved = true;
    } catch {
      setNotice(
        "Lịch sử thiết bị chưa sẵn sàng; đang giữ bản qua Code đã lưu.",
      );
    }
    if (!preserved && code === example.code && input === example.input)
      preserved = true;
    if (!preserved)
      setNotice(
        "Không thể giữ bản nháp. Hãy xuất .cpp hoặc JSON trước khi đổi code.",
      );
    return preserved;
  };
  const openDocument = async (
    source: string,
    stdin: string,
    id = exampleId,
  ) => {
    if (persistence.status === "conflict") {
      setNotice("Hãy giải quyết xung đột giữa các tab trước khi mở code khác.");
      return;
    }
    if (opening.current) return;
    opening.current = true;
    setOpeningDocument(true);
    stop();
    setResult(null);
    setIndex(0);
    setBusy(true);
    try {
      if (!(await preserveCurrent())) {
        setBusy(false);
        return;
      }
      setBreakpoints([]);
      setExampleId(id);
      setCode(source);
      setInput(stdin);
      setModal(null);
      execute(source, stdin, false);
      return true;
    } finally {
      opening.current = false;
      setOpeningDocument(false);
    }
  };
  const loadExample = (id: string) => {
    const e = examples.find((e) => e.id === id);
    if (e) void openDocument(e.code, e.input, id);
  };
  const loadCode = (source: string, stdin: string) => {
    void openDocument(source, stdin);
  };
  const jump = (n: number) => {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(steps.length - 1, n)));
  };
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === "cv-saved") setSaved(read<Saved[]>("cv-saved", []));
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  const play = () => {
    if (!result) {
      execute(code, input);
      return;
    }
    if (index >= steps.length - 1) setIndex(0);
    setPlaying((p) => !p);
  };
  const save = () => {
    const name = saveName.trim() || example.name;
    const list = [
      {
        id: crypto.randomUUID(),
        name,
        code,
        input,
        date: new Date().toLocaleDateString("vi-VN"),
      },
      ...read<Saved[]>("cv-saved", []),
    ];
    if (write("cv-saved", list)) {
      setSaved(list);
      setSaveName("");
      setNotice("Đã lưu trên trình duyệt này.");
    } else setNotice("Không thể lưu. Hãy xuất mã nguồn thành tệp.");
  };
  const exportCode = () => {
    const url = URL.createObjectURL(
      new Blob([code], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "codevision.cpp";
    a.click();
    URL.revokeObjectURL(url);
  };
  const resize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const bounds = workspace.current!.getBoundingClientRect();
    const move = (ev: PointerEvent) =>
      setSplit(
        Math.max(
          30,
          Math.min(65, ((ev.clientX - bounds.left) / bounds.width) * 100),
        ),
      );
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  };
  const stats = {
    conditions: steps.slice(0, index + 1).filter((s) => s.event === "condition")
      .length,
    swaps: steps.slice(0, index + 1).filter((s) => s.event === "swap").length,
    writes: steps
      .slice(0, index + 1)
      .flatMap((s) => s.accesses)
      .filter((a) => a.mode === "write").length,
  };
  return (
    <div className={`app ${aiOpen ? "ai-open" : ""}`}>
      <header className="topbar">
        <a className="brand" href="./">
          <span className="brand-icon">
            <Code2 size={24} />
          </span>
          <span>
            Code<span className="accent">Vision</span>
            <small>WRITE CODE. SEE HOW IT WORKS.</small>
          </span>
        </a>
        <div className="project-label">
          <span className="dot" /> Không gian học tập{" "}
          <span className="badge">BETA</span>
        </div>
        <div className="top-actions">
          <button
            className="ask-ai-button"
            onClick={() => setAiOpen((value) => !value)}
            aria-expanded={aiOpen}
          >
            <Sparkles size={16} /> Hỏi AI <span className="badge">0đ</span>
          </button>
          <span className="private-label">
            <span className="dot green" /> Chạy riêng trên trình duyệt
          </span>
          <button
            className="icon-button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Đổi giao diện"
            aria-label="Đổi giao diện"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="help-button" onClick={() => setModal("help")}>
            <CircleHelp size={17} /> Hướng dẫn
          </button>
          <a
            className="icon-button github"
            aria-label="GitHub source code"
            href="https://github.com/viethuy0627/codevision-poc"
            target="_blank"
            rel="noreferrer"
          >
            <Github size={19} />
          </a>
        </div>
      </header>
      <div className="app-body" inert={updating}>
        <aside className="sidebar">
          <div className="nav-label">KHÁM PHÁ</div>
          <button className="nav-item selected" onClick={() => setModal(null)}>
            <Braces size={18} /> Playground <span className="nav-indicator" />
          </button>
          <button
            className="nav-item"
            onClick={() => {
              setSearch("");
              setModal("library");
            }}
          >
            <BookOpen size={18} /> Thư viện bài mẫu{" "}
            <span className="count">{examples.length}</span>
          </button>
          <button
            className="nav-item"
            onClick={() => {
              setSearch("");
              setModal("reference");
            }}
          >
            <Layers size={18} /> Tra cứu C++ / STL
          </button>
          <button className="nav-item" onClick={() => setModal("saved")}>
            <FolderOpen size={18} /> Code đã lưu{" "}
            <span className="count">{saved.length}</span>
          </button>
          <button className="nav-item" onClick={() => setModal("tools")}>
            <BookOpen size={18} />
            Bàn học &amp; công cụ
          </button>
          <div className="sidebar-divider" />
          <div className="nav-label">LỘ TRÌNH CỦA BẠN</div>
          <div className="learning">
            <span className="tiny-icon">
              <Code2 size={15} />
            </span>
            <span>
              Lập trình C++<small>Khám phá từng dòng code</small>
            </span>
          </div>
          <div className="lesson-label">THỬ MỘT BÀI MẪU</div>
          {examples
            .filter((e) =>
              ["bubble", "vector", "stack-brackets", "bfs", "heap"].includes(
                e.id,
              ),
            )
            .map((e) => (
              <button
                key={e.id}
                className={`example-shortcut ${e.id === exampleId ? "active" : ""}`}
                onClick={() => loadExample(e.id)}
              >
                <span className="lesson-dot" />
                {e.name}
                {e.id === exampleId && <ChevronDown size={13} />}
              </button>
            ))}
          <div className="sidebar-bottom">
            <div className="tip-icon">
              <Lightbulb size={19} />
            </div>
            <strong>Hiểu code, từng bước một.</strong>
            <p>
              Đừng chỉ đọc kết quả.
              <br />
              Hãy xem cách nó được tạo ra.
            </p>
            <button onClick={() => setModal("help")}>
              Khám phá cách sử dụng <ArrowRight size={14} />
            </button>
          </div>
          <div className="version">
            <span className="dot green" /> C++ Interpreter <span>v0.1</span>
          </div>
        </aside>
        <main>
          <section className="page-heading">
            <div className="breadcrumb">
              Không gian học tập <span>/</span> <b>Playground</b>
            </div>
            <div className="heading-row">
              <div>
                <h1>
                  Biến code thành điều dễ hiểu<span>.</span>
                </h1>
                <p>Viết, chạy và khám phá điều gì diễn ra sau mỗi dòng lệnh.</p>
              </div>
              <div
                className={`local-status ${persistence.status !== "saved" ? "unsaved-status" : ""}`}
                data-testid="save-status"
                aria-live="polite"
              >
                {persistence.status === "saved" ? (
                  <Check size={14} />
                ) : (
                  <AlertTriangle size={14} />
                )}{" "}
                {persistence.status === "saved"
                  ? "Đã lưu cục bộ"
                  : persistence.status === "conflict"
                    ? "Xung đột giữa các tab"
                    : "Chưa lưu được"}
              </div>
            </div>
          </section>
          <SiteUpdateNotice
            disabled={busy || openingDocument || persistence.status !== "saved"}
            prepare={preserveCurrent}
          />
          {persistence.issues.length > 0 && <RecoveryPanel />}
          {persistence.status === "error" && (
            <p role="alert" className="storage-warning">
              Chưa lưu được bản hiện tại. Hãy xuất .cpp/JSON trước khi đóng
              trang.
            </p>
          )}
          {persistence.conflict && (
            <section className="storage-warning" aria-label="Xung đột bản nháp">
              <p>
                Tab khác đã lưu một bản khác. Bản bạn đang gõ vẫn được giữ
                nguyên.
              </p>
              <div className="tool-row">
                <button
                  className="secondary"
                  onClick={async () => {
                    if (!(await preserveCurrent())) return;
                    const remote = persistence.acceptRemote();
                    if (remote) {
                      setCode(remote.code);
                      setInput(remote.input);
                      setExampleId(
                        examples.some((e) => e.id === remote.example)
                          ? remote.example
                          : exampleId,
                      );
                      setBreakpoints([]);
                      execute(remote.code, remote.input, false);
                    }
                  }}
                >
                  Mở bản từ tab khác
                </button>
                <button
                  className="secondary"
                  onClick={async () => {
                    if (!(await persistence.keepMine()))
                      setNotice(
                        "Chưa thể giữ cả hai bản. Hãy xuất dữ liệu hoặc thử lại sau.",
                      );
                  }}
                >
                  Giữ bản của tôi
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    downloadText("codevision-this-tab.cpp", code, "text/plain")
                  }
                >
                  Xuất bản của tôi
                </button>
              </div>
            </section>
          )}
          {persistence.historyWarning && (
            <p className="panel-note" role="status">
              {persistence.historyWarning}
            </p>
          )}
          <section className="workbench" inert={openingDocument}>
            <div className="toolbar">
              <div className="toolbar-select">
                <span className="cpp-icon">C++</span>
                <select aria-label="Ngôn ngữ lập trình" defaultValue="cpp">
                  <option value="cpp">C++ · MVP</option>
                </select>
              </div>
              <div className="toolbar-separator" />
              <div className="sample-select">
                <FileCode2 size={16} />
                <select
                  aria-label="Chọn bài mẫu"
                  value={exampleId}
                  onChange={(e) => loadExample(e.target.value)}
                >
                  {examples.map((e) => (
                    <option value={e.id} key={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="toolbar-spacer" />
              <button
                className="icon-button"
                aria-label="Mở bàn học và công cụ"
                title="Test case, bài tập, so sánh và sao lưu"
                onClick={() => setModal("tools")}
              >
                <BookOpen size={16} />
              </button>
              <button
                className="icon-button"
                title="Tra cứu C++ / STL"
                aria-label="Tra cứu thư viện C++"
                onClick={() => {
                  setSearch("");
                  setModal("reference");
                }}
              >
                <Layers size={16} />
              </button>
              <button
                className="icon-button"
                title="Nhập mã nguồn"
                aria-label="Nhập mã nguồn"
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={16} />
              </button>
              <button
                className="icon-button"
                title="Xuất mã nguồn"
                aria-label="Xuất mã nguồn"
                onClick={exportCode}
              >
                <Download size={16} />
              </button>
              <button
                className="secondary save-button"
                onClick={() => setModal("saved")}
              >
                <Save size={15} /> Lưu
              </button>
              <button
                className="run-button"
                onClick={() => execute(code, input)}
                disabled={busy}
              >
                <Play size={14} fill="currentColor" />
                {busy ? "Đang phân tích…" : "Chạy code"} <kbd>Ctrl ↵</kbd>
              </button>
              <input
                hidden
                ref={fileInput}
                type="file"
                accept=".cpp,.cc,.cxx,.txt"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    if (file.size > 120000) {
                      setNotice(
                        "Tệp quá lớn; giới hạn mã nguồn là 30.000 ký tự.",
                      );
                      return;
                    }
                    if (await openDocument(await file.text(), input))
                      setNotice(`Đã nhập ${file.name}`);
                  }
                  e.target.value = "";
                }}
              />
            </div>
            <div
              className="workspace"
              ref={workspace}
              style={{ "--editor-width": `${split}%` } as CSSProperties}
            >
              <section className="code-pane">
                <div className="pane-header">
                  <span className="file-tab">
                    <span className="cpp-file">C++</span> main.cpp{" "}
                    <span className="file-dot" />
                  </span>
                  <div className="pane-header-right">
                    <span>UTF-8</span>
                    <button
                      className="icon-button"
                      title="Sao chép code"
                      aria-label="Sao chép code"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(code)
                          .then(() => setNotice("Đã sao chép mã nguồn."))
                          .catch(() =>
                            setNotice(
                              "Trình duyệt không cho phép sao chép. Hãy dùng chức năng xuất tệp.",
                            ),
                          )
                      }
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
                <CodeEditor
                  code={code}
                  onChange={edit}
                  line={step?.line ?? 0}
                  errorLine={result?.error?.line}
                  onDiagnostics={setDiagnostics}
                  onCursorChange={setCursor}
                  breakpoints={breakpoints}
                  onBreakpointToggle={(line) =>
                    setBreakpoints((xs) =>
                      xs.includes(line)
                        ? xs.filter((x) => x !== line)
                        : [...xs, line].sort((a, b) => a - b),
                    )
                  }
                />
                <div className="editor-footer">
                  <span>
                    <span className="dot purple" /> C++ tập con giáo dục
                  </span>
                  <button onClick={() => setModal("help")}>
                    Cú pháp hỗ trợ <ArrowRight size={12} />
                  </button>
                  <span>
                    <span title="Tab: 4 dấu cách. Shift+Tab: lùi lề. Esc rồi Tab: thoát editor.">
                      Spaces: 4
                    </span>{" "}
                    · Ln {cursor.line}, Col {cursor.column}
                  </span>
                </div>
              </section>
              <div
                className="splitter"
                role="separator"
                aria-label="Điều chỉnh kích thước editor"
                aria-valuenow={Math.round(split)}
                tabIndex={0}
                onPointerDown={resize}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft")
                    setSplit((s) => Math.max(30, s - 2));
                  if (e.key === "ArrowRight")
                    setSplit((s) => Math.min(65, s + 2));
                }}
              />
              <section className="visual-pane">
                <div className="pane-header">
                  <span className="section-title">
                    <Layers size={16} /> Trực quan hóa
                  </span>
                  <span className="live-badge">
                    <span className="dot green" />{" "}
                    {playing
                      ? "ĐANG CHẠY"
                      : busy
                        ? "ĐANG PHÂN TÍCH"
                        : "THEO TỪNG BƯỚC"}
                  </span>
                </div>
                <div className="visual-content">
                  <div className="visual-heading">
                    <div>
                      <span className="eyebrow">
                        {code === example.code
                          ? example.category.toUpperCase()
                          : "MÃ TÙY CHỈNH"}
                      </span>
                      <h2>
                        {code === example.code ? example.name : "Code của bạn"}
                      </h2>
                    </div>
                    <button
                      className="icon-button"
                      title="Xem mô tả bài mẫu"
                      onClick={() => {
                        setSearch(example.name);
                        setModal("library");
                      }}
                      aria-label="Xem mô tả bài mẫu"
                    >
                      <CircleHelp size={17} />
                    </button>
                  </div>
                  <div className="data-view">
                    <div className="data-heading">
                      <span>
                        <Database size={13} />{" "}
                        {arrays.length
                          ? "Cấu trúc dữ liệu"
                          : "Trạng thái chương trình"}
                      </span>
                      <div className="view-toggle">
                        <button
                          className={viewMode === "bars" ? "active" : ""}
                          onClick={() => setViewMode("bars")}
                          aria-label="Hiển thị cột"
                        >
                          <span>▥</span>
                        </button>
                        <button
                          className={viewMode === "cells" ? "active" : ""}
                          onClick={() => setViewMode("cells")}
                          aria-label="Hiển thị ô"
                        >
                          <span>▦</span>
                        </button>
                      </div>
                    </div>
                    {arrays.length ? (
                      <>
                        {arrays.length > 1 && (
                          <select
                            className="data-select"
                            aria-label="Cấu trúc đang xem"
                            value={activeData}
                            onChange={(e) => setSelectedData(e.target.value)}
                          >
                            {arrays.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} · {v.type}
                              </option>
                            ))}
                          </select>
                        )}
                        {arrays
                          .filter((v) => v.id === activeData)
                          .map((v) => (
                            <StructureInspector
                              key={v.id}
                              variable={v}
                              step={step}
                            >
                              {["map", "set"].includes(v.container ?? "") ||
                              (v.type.includes("pair<") && !v.container) ||
                              (v.container === "vector" &&
                                Array.isArray(v.value) &&
                                v.value.some(Array.isArray)) ? (
                                <CollectionView variable={v} />
                              ) : v.container && v.container !== "vector" ? (
                                <ContainerView variable={v} step={step} />
                              ) : (
                                <ArrayView
                                  variable={v}
                                  step={step}
                                  mode={viewMode}
                                />
                              )}
                            </StructureInspector>
                          ))}
                      </>
                    ) : (
                      <div className="scalar-diagram">
                        {scalars.length ? (
                          scalars.slice(-6).map((v) => (
                            <div
                              key={v.id}
                              className={`scalar-box ${step?.changes.includes(v.id) ? "changed" : ""}`}
                            >
                              <small>{v.type}</small>
                              <strong>{format(v.value, v.type)}</strong>
                              <span>{v.name}</span>
                            </div>
                          ))
                        ) : (
                          <div className="empty-visual">
                            <Braces size={32} />
                            <p>
                              {busy
                                ? "Đang tạo lịch sử thực thi…"
                                : result
                                  ? "Chương trình sẵn sàng. Tiến một bước để bắt đầu."
                                  : "Mã nguồn đã thay đổi. Chạy code để tạo trực quan hóa."}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="legend">
                      <span>
                        <i className="legend-default" /> Dữ liệu
                      </span>
                      <span>
                        <i className="legend-read" /> Đang truy cập
                      </span>
                      <span>
                        <i className="legend-write" /> Vừa cập nhật
                      </span>
                    </div>
                  </div>
                  <div
                    className={`explanation ${step?.condition === false ? "condition-false" : ""}`}
                  >
                    <div className="explanation-icon">
                      <Lightbulb size={18} />
                    </div>
                    <div>
                      <div className="explanation-title">
                        Điều gì đang xảy ra?{" "}
                        <span>{step ? `DÒNG ${step.line}` : "SẴN SÀNG"}</span>
                      </div>
                      <p aria-live="polite">
                        {step?.explanation ??
                          "Chỉnh sửa mã nguồn bên trái và nhấn Chạy code. Mọi giải thích đều được tạo từ trạng thái thực thi thật."}
                      </p>
                    </div>
                  </div>
                  <div
                    className="state-tabs"
                    role="tablist"
                    aria-label="Thông tin thực thi"
                  >
                    {[
                      ["variables", "Biến", Braces],
                      ["memory", "Bộ nhớ", Database],
                      ["stack", "Call Stack", Layers],
                      ["history", "Lịch sử", RotateCcw],
                    ].map(([id, label, Icon]) => {
                      const I = Icon as typeof Braces;
                      return (
                        <button
                          role="tab"
                          aria-selected={tab === id}
                          key={String(id)}
                          className={tab === id ? "active" : ""}
                          onClick={() => setTab(String(id))}
                        >
                          <I size={14} />
                          {String(label)}
                          {id === "variables" && (
                            <span>{step?.variables.length ?? 0}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="state-panel">
                    {tab === "variables" && (
                      <table>
                        <thead>
                          <tr>
                            <th>TÊN BIẾN</th>
                            <th>KIỂU</th>
                            <th>GIÁ TRỊ</th>
                            <th>PHẠM VI</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...(step?.variables ?? [])].reverse().map((v) => (
                            <tr
                              key={v.id}
                              className={
                                step?.changes.includes(v.id)
                                  ? "changed-row"
                                  : ""
                              }
                            >
                              <td>
                                <span className="variable-name">{v.name}</span>
                              </td>
                              <td>
                                <span className="type-tag">{v.type}</span>
                              </td>
                              <td
                                className="value-cell"
                                title={format(v.value, v.type)}
                              >
                                {step?.changes.includes(v.id) &&
                                  step.before.some((b) => b.id === v.id) && (
                                    <span className="previous-value">
                                      {format(
                                        step.before.find((b) => b.id === v.id)!
                                          .value,
                                        v.type,
                                      )}{" "}
                                      →{" "}
                                    </span>
                                  )}
                                {format(v.value, v.type)}
                                {step?.changes.includes(v.id) && (
                                  <span className="change-dot" />
                                )}
                              </td>
                              <td className="muted">{v.scope}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {tab === "memory" && (
                      <>
                        <p className="panel-note">
                          Địa chỉ mô phỏng phục vụ học tập; không phải bộ nhớ
                          vật lý hay bố cục C++ thật.
                        </p>
                        <table>
                          <thead>
                            <tr>
                              <th>ĐỊA CHỈ</th>
                              <th>BIẾN</th>
                              <th>GIÁ TRỊ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {step?.variables.map((v) => (
                              <tr key={v.id}>
                                <td className="mono accent">{v.address}</td>
                                <td>{v.name}</td>
                                <td className="mono">
                                  {format(v.value, v.type)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                    {tab === "stack" && (
                      <div className="stack-list">
                        {[...(step?.stack ?? [])].reverse().map((frame, i) => (
                          <div
                            className={`stack-frame ${i === 0 ? "current" : ""}`}
                            key={frame.id}
                          >
                            <span>
                              {i === 0 ? (
                                <ArrowRight size={15} />
                              ) : (
                                <Layers size={15} />
                              )}
                            </span>
                            <div>
                              <strong>{frame.name}()</strong>
                              <small>
                                {frame.variables
                                  .filter((v) => !Array.isArray(v.value))
                                  .map(
                                    (v) =>
                                      `${v.name} = ${format(v.value, v.type)}`,
                                  )
                                  .join(" · ") || "Không có biến cục bộ"}
                              </small>
                            </div>
                            <code>#{frame.id}</code>
                          </div>
                        ))}
                        {!step?.stack.length && (
                          <p className="panel-note">
                            Chưa có lời gọi hàm đang hoạt động.
                          </p>
                        )}
                      </div>
                    )}
                    {tab === "history" && (
                      <div className="history-list">
                        {steps.slice(0, index + 1).map((s, i) => (
                          <button
                            key={s.id}
                            className={i === index ? "active" : ""}
                            onClick={() => jump(i)}
                          >
                            <span>{i + 1}</span>
                            <b>Dòng {s.line}</b>
                            <small>{s.explanation}</small>
                          </button>
                        ))}
                      </div>
                    )}
                    {!step?.variables.length && tab === "variables" && (
                      <p className="panel-note">
                        Các biến sẽ xuất hiện khi được khai báo.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </div>
            <Debugger
              steps={steps}
              index={index}
              breakpoints={breakpoints}
              onBreakpoints={setBreakpoints}
              cursorLine={cursor.line}
              onJump={jump}
            />
            <div className="playback">
              <div className="playback-buttons">
                <button
                  className="icon-button"
                  title="Về bước đầu"
                  aria-label="Về bước đầu"
                  onClick={() => jump(0)}
                  disabled={!steps.length}
                >
                  <SkipBack size={17} />
                </button>
                <button
                  className="icon-button"
                  title="Bước trước"
                  aria-label="Bước trước"
                  onClick={() => jump(index - 1)}
                  disabled={!steps.length || index === 0}
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  className="play-circle"
                  title={playing ? "Tạm dừng" : "Phát"}
                  aria-label={playing ? "Tạm dừng" : "Phát"}
                  onClick={play}
                  disabled={busy}
                >
                  {playing ? (
                    <Pause size={17} fill="currentColor" />
                  ) : (
                    <Play size={17} fill="currentColor" />
                  )}
                </button>
                <button
                  className="icon-button"
                  title="Bước tiếp"
                  aria-label="Bước tiếp"
                  onClick={() => jump(index + 1)}
                  disabled={!steps.length || index >= steps.length - 1}
                >
                  <ArrowRight size={18} />
                </button>
                <button
                  className="icon-button"
                  title="Đến bước cuối"
                  aria-label="Đến bước cuối"
                  onClick={() => jump(steps.length - 1)}
                  disabled={!steps.length}
                >
                  <SkipForward size={17} />
                </button>
                <span className="control-divider" />
                <button
                  className="icon-button"
                  title="Dừng"
                  aria-label="Dừng"
                  onClick={stop}
                >
                  <Square size={14} />
                </button>
                <button
                  className="icon-button"
                  title="Đặt lại"
                  aria-label="Đặt lại"
                  onClick={() => {
                    stop();
                    setIndex(0);
                  }}
                >
                  <RotateCcw size={16} />
                </button>
              </div>
              <span className="step-count">
                Bước <b>{steps.length ? index + 1 : 0}</b>
                <span>/ {steps.length}</span>
              </span>
              <input
                className="timeline"
                type="range"
                aria-label="Timeline thực thi"
                min="0"
                max={Math.max(1, steps.length - 1)}
                value={index}
                disabled={!steps.length}
                onChange={(e) => jump(Number(e.target.value))}
              />
              <div className="speed-control">
                <Settings2 size={14} />
                <select
                  aria-label="Tốc độ thực thi"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  <option value="0.5">0.5 bước/s</option>
                  <option value="1">1 bước/s</option>
                  <option value="2">2 bước/s</option>
                  <option value="4">4 bước/s</option>
                  <option value="8">8 bước/s</option>
                </select>
              </div>
            </div>
            <section className={`console ${consoleOpen ? "open" : ""}`}>
              <div className="console-header">
                <button
                  className="console-tab"
                  onClick={() => setConsoleOpen(!consoleOpen)}
                >
                  <Terminal size={15} /> Console{" "}
                  <ChevronDown
                    size={13}
                    className={consoleOpen ? "" : "rotated"}
                  />
                </button>
                <div>
                  <span className="console-count">
                    {diagnostics.some((d) => d.severity === "error")
                      ? `${diagnostics.filter((d) => d.severity === "error").length} lỗi trong code`
                      : result?.error
                        ? "1 lỗi thực thi"
                        : diagnostics.length
                          ? `${diagnostics.length} cảnh báo`
                          : "0 lỗi"}
                  </span>
                  <span className="console-meta">stdin / stdout</span>
                  <button
                    className="icon-button"
                    title="Ẩn/hiện console"
                    aria-label="Ẩn hiện console"
                    onClick={() => setConsoleOpen(!consoleOpen)}
                  >
                    <Maximize2 size={13} />
                  </button>
                </div>
              </div>
              {consoleOpen && (
                <div className="console-body">
                  <div className="stdin">
                    <label htmlFor="stdin">
                      ĐẦU VÀO <span>stdin</span>
                    </label>
                    <textarea
                      id="stdin"
                      value={input}
                      placeholder="Nhập dữ liệu trước khi chạy…"
                      onChange={(e) => {
                        setInput(e.target.value);
                        stop();
                        setResult(null);
                        setIndex(0);
                      }}
                    />
                    <small>Các giá trị cách nhau bởi khoảng trắng.</small>
                  </div>
                  <div className="stdout">
                    <div className="output-label">
                      ĐẦU RA <span>stdout</span>
                      {result && <small>{result.duration.toFixed(1)} ms</small>}
                    </div>
                    {result?.error ? (
                      <div className="error-message" role="alert">
                        <strong>
                          Dòng {result.error.line}, cột {result.error.column}
                        </strong>
                        <p>{result.error.message}</p>
                        <pre>{step?.output}</pre>
                      </div>
                    ) : (
                      <pre data-testid="output">
                        {step?.output || (
                          <span className="console-placeholder">
                            {result
                              ? "Chưa có output tại bước này."
                              : "Nhấn Chạy code để bắt đầu."}
                          </span>
                        )}
                      </pre>
                    )}
                    <span className="console-prompt">
                      ❯ <span className={playing ? "cursor blink" : "cursor"} />
                    </span>
                  </div>
                </div>
              )}
            </section>
          </section>
          <footer className="workspace-footer">
            <span>
              <span className="dot green" />{" "}
              {result?.error
                ? "Đã dừng với lỗi"
                : busy
                  ? "Đang phân tích"
                  : playing
                    ? "Đang thực thi"
                    : "Sẵn sàng"}
              <span className="footer-divider">|</span>
              {stats.conditions} điều kiện{" "}
              <span className="footer-divider">·</span>
              {stats.swaps} hoán đổi <span className="footer-divider">·</span>
              {stats.writes} lần ghi mảng
            </span>
            <span>
              <Zap size={12} /> Không API. Không gửi code ra ngoài.
            </span>
          </footer>
          <div className="bottom-hint">
            <Lightbulb size={14} />
            <span>
              Mẹo: Thay đổi dữ liệu của mảng, rồi chạy lại để khám phá thuật
              toán theo cách của bạn.
            </span>
            <button onClick={() => setModal("help")}>
              Tìm hiểu thêm <ArrowRight size={13} />
            </button>
          </div>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
          <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
            <X size={14} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <Modal
            onClose={() => setModal(null)}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "library"
                ? "Thư viện bài mẫu"
                : modal === "saved"
                  ? "Code đã lưu"
                  : modal === "tools"
                    ? "Bàn học và công cụ"
                    : modal === "reference"
                      ? "Tra cứu C++ / STL"
                      : "Hướng dẫn và cú pháp"
            }
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">
                  CODEVISION /{" "}
                  {modal === "help" ? "TÀI LIỆU" : "KHÔNG GIAN CỦA BẠN"}
                </span>
                <h2>
                  {modal === "library"
                    ? "Thư viện bài mẫu"
                    : modal === "saved"
                      ? "Code đã lưu"
                      : modal === "tools"
                        ? "Bàn học và công cụ"
                        : modal === "reference"
                          ? "Tra cứu C++ / STL"
                          : "Bắt đầu với CodeVision"}
                </h2>
              </div>
              <button
                className="icon-button"
                aria-label="Đóng"
                onClick={() => setModal(null)}
              >
                <X size={21} />
              </button>
            </div>
            {modal === "tools" && (
              <Toolbox
                code={code}
                input={input}
                expected={code === example.code ? example.expected : ""}
                onLoad={loadCode}
                onVisualize={(stdin) => {
                  setInput(stdin);
                  setModal(null);
                  execute(code, stdin, false);
                }}
              />
            )}
            {modal === "reference" && (
              <>
                <div className="search-box">
                  <Search size={17} />
                  <input
                    aria-label="Tìm thư viện STL"
                    placeholder="vector, push_back, sort, long long…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <LibraryReference search={search} onExample={loadExample} />
              </>
            )}
            {modal === "library" && (
              <>
                <div className="search-box">
                  <Search size={17} />
                  <input
                    aria-label="Tìm bài mẫu"
                    placeholder="Tìm thuật toán, chủ đề, độ khó…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="example-grid">
                  {examples
                    .filter((e) =>
                      `${e.name} ${e.category} ${e.difficulty} ${e.concepts}`
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((e) => (
                      <button
                        className="example-card"
                        key={e.id}
                        onClick={() => loadExample(e.id)}
                      >
                        <div>
                          <span className="badge">{e.category}</span>
                          <small>{e.difficulty}</small>
                        </div>
                        <h3>
                          {e.name}
                          <ArrowRight size={16} />
                        </h3>
                        <p>{e.description}</p>
                        <span className="concepts">{e.concepts}</span>
                        {e.complexity && (
                          <small className="complexity">{e.complexity}</small>
                        )}
                        <code>Output: {JSON.stringify(e.expected)}</code>
                      </button>
                    ))}
                </div>
              </>
            )}
            {modal === "saved" && (
              <>
                <p className="modal-intro">
                  Lưu trên trình duyệt và thiết bị hiện tại. Xuất tệp để sao lưu
                  hoặc chuyển sang máy khác.
                </p>
                <div className="save-form">
                  <input
                    aria-label="Tên đoạn code"
                    placeholder={example.name}
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    maxLength={80}
                  />
                  <button className="run-button" onClick={save}>
                    <Plus size={16} /> Lưu code hiện tại
                  </button>
                  <button className="secondary" onClick={exportCode}>
                    <ArrowDownToLine size={16} /> Xuất .cpp
                  </button>
                </div>
                <div className="saved-list">
                  {saved.map((s) => (
                    <div className="saved-item" key={s.id}>
                      <FileCode2 size={22} />
                      <div>
                        <input
                          aria-label={`Đổi tên ${s.name}`}
                          value={s.name}
                          maxLength={80}
                          onChange={(e) => {
                            const list = read<Saved[]>("cv-saved", []).map(
                              (x) =>
                                x.id === s.id
                                  ? { ...x, name: e.target.value }
                                  : x,
                            );
                            if (write("cv-saved", list)) setSaved(list);
                          }}
                        />
                        <small>
                          {s.date} · {s.code.split("\n").length} dòng
                        </small>
                      </div>
                      <button
                        className="secondary"
                        onClick={() => {
                          loadCode(s.code, s.input);
                        }}
                      >
                        Mở <ArrowRight size={14} />
                      </button>
                      <button
                        className="icon-button danger"
                        aria-label={`Xóa ${s.name}`}
                        onClick={() => {
                          const list = read<Saved[]>("cv-saved", []).filter(
                            (x) => x.id !== s.id,
                          );
                          if (write("cv-saved", list)) setSaved(list);
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {!saved.length && (
                    <div className="empty-saved">
                      <FolderOpen size={32} />
                      <p>Chưa có đoạn code nào được lưu.</p>
                    </div>
                  )}
                </div>
              </>
            )}
            {modal === "help" && (
              <div className="help-content">
                <div className="help-hero">
                  <span className="brand-icon">
                    <Code2 size={28} />
                  </span>
                  <p>
                    Write code. See how it works.
                    <br />
                    <span>Quan sát cách C++ thực thi, từng bước một.</span>
                  </p>
                </div>
                <h3>1. Viết → Chạy → Khám phá</h3>
                <p>
                  Chọn bài mẫu hoặc nhập code. Điền stdin trước khi chạy. Nhấn{" "}
                  <kbd>Ctrl + Enter</kbd>, dùng nút tiến/lùi, Phát/Tạm dừng hoặc
                  kéo timeline. Console, biến, bộ nhớ và call stack cùng cập
                  nhật theo bước đang chọn. Tab chèn dấu cách theo lề 4 cột;
                  Shift+Tab lùi lề, Enter giữ lề. Esc rồi Tab để chuyển ra ngoài
                  editor. Lỗi cú pháp và tên biến/hàm sai được gạch đỏ ngay khi
                  ngừng gõ một chút; di chuột lên gạch đỏ để xem lỗi, F8 tới lỗi
                  tiếp theo. Ctrl+F tìm trong editor; kéo vạch giữa để đổi kích
                  thước.
                </p>
                <h3>2. C++ được hỗ trợ</h3>
                <p>
                  Đây là interpreter cho một tập con giáo dục, không phải
                  compiler C++ đầy đủ. Chỉ C++ có bộ máy thực thi; các ngôn ngữ
                  khác chưa được cung cấp.
                </p>
                <ul>
                  <li>
                    int 32 bit, long long/size_t 64 bit, double, float, bool,
                    char ASCII, string, auto, const. Khai báo nhiều biến cùng
                    kiểu. int main() bắt buộc.
                  </li>
                  <li>
                    Phép + − * / %, so sánh, && || !, gán = += −= *= /= %=, ++
                    và --. Chia int cắt về 0, short circuit logic.
                  </li>
                  <li>
                    if/else, for, range-for, while, break, continue; khối và
                    phạm vi biến.
                  </li>
                  <li>
                    Hàm định nghĩa trước hoặc sau main, tham số theo giá trị
                    hoặc tham chiếu/const tham chiếu, return, đệ quy. Không
                    overload hoặc prototype.
                  </li>
                  <li>
                    Mảng một chiều: int a[5] = {"{1, 2}"}; hoặc int a[] ={" "}
                    {"{1, 2}"}; đọc/ghi a[i], swap(a[i], a[j]).
                  </li>
                  <li>
                    cin &gt;&gt; biến; cout &lt;&lt; biểu thức &lt;&lt; endl.
                    string hỗ trợ nối, so sánh, nhập/xuất, chỉ số và substr;
                    truy cập ký tự giới hạn ASCII. cin string đọc một từ.
                  </li>
                  <li>
                    vector lồng nhau, pair, map, set, stack, queue,
                    priority_queue/min heap; sort, reverse, lower_bound, unique,
                    accumulate, iota và các hàm khác trong Tra cứu C++ / STL.
                    #include &lt;bits/stdc++.h&gt; hoặc từng header được hỗ trợ;
                    using namespace std hoặc std::.
                  </li>
                </ul>
                <h3>3. Giới hạn cần biết</h3>
                <p>
                  Chưa hỗ trợ con trỏ tổng quát, struct/class, template tùy ý,
                  unordered_map/deque, mảng thô nhiều chiều, truyền mảng thô vào
                  hàm, toán tử bit, ternary, static_cast, unsigned int, ký pháp
                  số mũ và macro. Dùng vector để truyền dãy số vào hàm. Kích
                  thước mảng biểu thức là tiện ích của interpreter; C++ chuẩn
                  chỉ chấp nhận hằng số ở vị trí đó.
                </p>
                <p>
                  Thứ tự đánh giá được cố định từ trái sang phải trong
                  interpreter. Tránh thay đổi cùng một biến nhiều lần trong một
                  biểu thức và tránh phụ thuộc vào thứ tự đối số. float/double
                  và định dạng output là mô phỏng số học trình duyệt, không đảm
                  bảo khớp mọi compiler. Các chương trình dùng hành vi không xác
                  định không thuộc phạm vi cam kết.
                </p>
                <h3>4. Riêng tư và an toàn</h3>
                <p>
                  Code chạy qua AST trong Worker, không dùng eval, không có API
                  DOM, filesystem hoặc network cho chương trình. Worker có thể
                  bị hủy bằng nút Dừng. Giới hạn: 30.000 ký tự code, 2.500 bước,
                  256 phần tử/mảng hoặc container, 40 lớp gọi hàm, 12 MB lịch sử
                  và worker tối đa 6 giây. Lỗi đọc biến chưa khởi tạo, vượt chỉ
                  số và chia 0 được báo rõ. Sửa kích thước vector có thể làm
                  iterator/tham chiếu mất hiệu lực; bộ máy phát hiện khi dùng
                  lại. Capacity là mô phỏng, không cam kết giống chiến lược cấp
                  phát của từng compiler.
                </p>
                <p>
                  Lưu tự động và code đã lưu dùng localStorage. Không đăng nhập,
                  không analytics. AI tùy chọn chạy cục bộ qua WebGPU, cần tải
                  mô hình lần đầu; code không gửi ra ngoài. Bản production hỗ
                  trợ offline sau khi service worker đã cache đầy đủ tài nguyên;
                  lần tải đầu cần mạng.
                </p>
                <a
                  className="doc-link"
                  href="https://github.com/viethuy0627/codevision-poc/blob/main/SUPPORTED_SYNTAX.md"
                  target="_blank"
                  rel="noreferrer"
                >
                  Xem đặc tả cú pháp và giới hạn <ArrowRight size={15} />
                </a>
              </div>
            )}
          </Modal>
        </div>
      )}
      {aiOpen && (
        <Suspense
          fallback={
            <aside className="ai-drawer" aria-label="Đang mở trợ lý AI">
              <div className="ai-header">
                Đang mở trợ lý AI…
                <button
                  className="icon-button"
                  aria-label="Đóng trợ lý AI"
                  onClick={() => setAiOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </aside>
          }
        >
          <Assistant
            context={{
              code,
              input,
              line: index === 0 ? cursor.line : (step?.line ?? cursor.line),
              step,
              error: result?.error,
              diagnostics,
            }}
            onClose={() => setAiOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
function ArrayView({
  variable,
  step,
  mode,
}: {
  variable: Variable;
  step: TraceStep | undefined;
  mode: string;
}) {
  const values = variable.value as (number | string | boolean | null)[],
    numeric = values.every((v) => typeof v === "number"),
    max = Math.max(1, ...values.map((v) => Math.abs(Number(v) || 0))),
    previous = step?.before.find((v) => v.id === variable.id)?.value;
  return (
    <div className="array-visual">
      <div className="array-label">
        <code>{variable.name}</code>
        <span>
          {variable.type}
          {variable.referenceTo ? ` · → ${variable.referenceTo}` : ""}
        </span>
      </div>
      <div
        className={`array-items ${mode === "cells" || !numeric ? "cell-mode" : "bar-mode"}`}
      >
        {!values.length && (
          <div className="container-empty">Rỗng · size = 0</div>
        )}
        {values.map((value, i) => {
          const accesses =
              step?.accesses.filter(
                (a) => a.name === variable.name && a.index === i,
              ) ?? [],
            changed = Array.isArray(previous) && previous[i] !== value,
            write = accesses.some((a) => a.mode === "write");
          return (
            <div
              className={`array-item ${write || changed ? "write" : accesses.length ? "read" : ""}`}
              key={i}
            >
              <div
                className="array-bar"
                style={
                  mode === "bars" && numeric
                    ? {
                        height: `${Math.max(24, (Math.abs(Number(value)) / max) * 112)}px`,
                      }
                    : undefined
                }
              >
                <span>{value === null ? "?" : String(value)}</span>
              </div>
              <span className="array-index">{i}</span>
              {accesses.length > 0 && (
                <span className="array-access">{write ? "↑" : "↑"}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="array-caption">
        {values.length} phần tử <span>·</span> chỉ số bắt đầu từ 0
        {variable.container === "vector" && (
          <span className="vector-capacity">
            {" "}
            · size = {values.length} · capacity = {variable.capacity} (mô phỏng)
          </span>
        )}
      </div>
    </div>
  );
}
