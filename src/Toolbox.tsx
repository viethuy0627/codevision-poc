import { useEffect, useRef, useState } from "react";
import { runCode } from "./run-client";
import { GraphLab } from "./GraphLab";
import {
  RecoveryPanel,
  HistoryPanel,
  StorageHealth,
  downloadText,
} from "./RecoveryPanel";
import {
  lessons,
  comparisonCode,
  sortingNames,
  type Sorting,
} from "./learning";
import {
  readLocal,
  writeLocal,
  normalizeOutput,
  outputDifference,
  exportWorkspace,
  importWorkspace,
  type TestCase,
  type LessonProgress,
} from "./workspace";
interface CaseResult {
  test: TestCase;
  actual: string;
  passed: boolean;
  error?: string;
  steps: number;
}
type Tab = "tests" | "lessons" | "compare" | "graph" | "backup";
export function Toolbox({
  code,
  input,
  expected,
  onLoad,
  onVisualize,
}: {
  code: string;
  input: string;
  expected: string;
  onLoad: (code: string, input: string) => void;
  onVisualize: (input: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("tests"),
    [cases, setCases] = useState<TestCase[]>(() =>
      readLocal("cv-tests", [
        { id: crypto.randomUUID(), name: "Ca 1", input, expected },
      ]),
    ),
    [results, setResults] = useState<CaseResult[]>([]),
    [running, setRunning] = useState(false),
    [message, setMessage] = useState(""),
    [whitespace, setWhitespace] = useState(true),
    [progress, setProgress] = useState<Record<string, LessonProgress>>(() =>
      readLocal("cv-progress", {}),
    ),
    [hintCounts, setHintCounts] = useState<Record<string, number>>({}),
    [activeLesson, setActiveLesson] = useState<string | null>(() =>
      readLocal("cv-active-lesson", null),
    ),
    [lessonSearch, setLessonSearch] = useState(""),
    [stage, setStage] = useState(""),
    [completion, setCompletion] = useState("all");
  const control = useRef<AbortController | null>(null),
    token = useRef(0);
  useEffect(
    () => () => {
      token.current++;
      control.current?.abort();
    },
    [],
  );
  function updateCases(next: TestCase[]) {
    if (writeLocal("cv-tests", next)) {
      setCases(next);
      setResults([]);
    } else
      setMessage(
        "Không thể lưu bộ test. Hãy xuất bản sao lưu và dọn dung lượng.",
      );
  }
  async function runTests(tests: TestCase[], lessonId?: string) {
    control.current?.abort();
    const run = ++token.current,
      controller = new AbortController();
    control.current = controller;
    setRunning(true);
    setResults([]);
    setMessage("");
    setTab("tests");
    const list: CaseResult[] = [];
    for (const test of tests) {
      if (controller.signal.aborted) break;
      try {
        const result = await runCode(code, test.input, controller.signal);
        if (run !== token.current) return;
        const actual = result.steps.at(-1)?.output ?? "";
        list.push({
          test,
          actual,
          passed:
            !result.error &&
            normalizeOutput(actual, lessonId ? true : whitespace) ===
              normalizeOutput(test.expected, lessonId ? true : whitespace),
          error: result.error
            ? `Dòng ${result.error.line}: ${result.error.message}`
            : undefined,
          steps: result.steps.length,
        });
      } catch (e) {
        if (controller.signal.aborted) break;
        list.push({
          test,
          actual: "",
          passed: false,
          error: String(e instanceof Error ? e.message : e),
          steps: 0,
        });
      }
      if (run === token.current) setResults([...list]);
    }
    if (run !== token.current) return;
    if (
      lessonId &&
      list.length === tests.length &&
      !controller.signal.aborted
    ) {
      const all = list.every((r) => r.passed),
        latest = readLocal<Record<string, LessonProgress>>("cv-progress", {}),
        next = {
          ...latest,
          [lessonId]: {
            completed: all || latest[lessonId]?.completed === true,
            attempts: (latest[lessonId]?.attempts ?? 0) + 1,
            lastRun: new Date().toISOString(),
          },
        };
      if (writeLocal("cv-progress", next)) setProgress(next);
      else setMessage("Đã chấm nhưng không thể lưu tiến độ.");
    }
    if (controller.signal.aborted)
      setMessage("Đã dừng. Những ca chưa chạy chưa có kết quả.");
    setRunning(false);
  }
  const active = lessons.find((l) => l.id === activeLesson);
  return (
    <div className="toolbox">
      <div className="tool-tabs" role="tablist" aria-label="Công cụ học tập">
        {(
          [
            ["tests", "Bộ test case"],
            ["lessons", "Lộ trình bài tập"],
            ["compare", "So sánh thuật toán"],
            ["graph", "Đồ thị có trọng số"],
            ["backup", "Sao lưu & duy trì"],
          ] as [Tab, string][]
        ).map(([id, name]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="tool-message">
          {message}
        </p>
      )}
      {tab === "tests" && (
        <div className="test-workspace">
          <p className="modal-intro">
            Chạy tối đa 10 ca trên code hiện tại, mỗi ca dùng Worker riêng và có
            giới hạn thực thi. Đóng cửa sổ hoặc nhấn Dừng để hủy. Bộ test công
            khai phục vụ tự học.
          </p>
          <label>
            <input
              type="checkbox"
              checked={whitespace}
              disabled={running}
              onChange={(e) => {
                setWhitespace(e.target.checked);
                setResults([]);
              }}
            />{" "}
            Bỏ khác biệt khoảng trắng khi so output
          </label>
          <div className="tool-row">
            <button
              className="run-button"
              disabled={running || !cases.length}
              onClick={() => runTests(cases)}
            >
              Chạy tất cả test
            </button>
            <button
              className="secondary"
              disabled={!running}
              onClick={() => control.current?.abort()}
            >
              Dừng kiểm thử
            </button>
            <button
              className="secondary"
              disabled={running || cases.length >= 10}
              onClick={() =>
                updateCases([
                  ...cases,
                  {
                    id: crypto.randomUUID(),
                    name: `Ca ${cases.length + 1}`,
                    input: "",
                    expected: "",
                  },
                ])
              }
            >
              Thêm test case
            </button>
          </div>
          {active && (
            <div className="active-lesson">
              <strong>Bài đang luyện: {active.title}</strong>
              <p>
                Chấm bằng {active.tests.length} ca chuẩn của bài, độc lập với
                các ca bạn tự sửa.
              </p>
              <button
                className="secondary"
                disabled={running}
                onClick={() => runTests(active.tests, active.id)}
              >
                Chấm bài {active.title}
              </button>
            </div>
          )}
          {cases.map((c, i) => (
            <fieldset className="test-card" key={c.id} disabled={running}>
              <legend>Test {i + 1}</legend>
              <div className="tool-row">
                <input
                  aria-label={`Tên test ${i + 1}`}
                  value={c.name}
                  maxLength={100}
                  onChange={(e) =>
                    updateCases(
                      cases.map((x) =>
                        x.id === c.id ? { ...x, name: e.target.value } : x,
                      ),
                    )
                  }
                />
                <button className="secondary" onClick={() => runTests([c])}>
                  Chạy ca {i + 1}
                </button>
                <button
                  className="secondary"
                  aria-label={`Xóa test ${i + 1}`}
                  onClick={() =>
                    updateCases(cases.filter((x) => x.id !== c.id))
                  }
                >
                  Xóa
                </button>
              </div>
              <div className="test-inputs">
                <label>
                  Input
                  <textarea
                    aria-label={`Input test ${i + 1}`}
                    maxLength={8000}
                    value={c.input}
                    onChange={(e) =>
                      updateCases(
                        cases.map((x) =>
                          x.id === c.id ? { ...x, input: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Output mong đợi
                  <textarea
                    aria-label={`Output mong đợi test ${i + 1}`}
                    maxLength={10000}
                    value={c.expected}
                    onChange={(e) =>
                      updateCases(
                        cases.map((x) =>
                          x.id === c.id
                            ? { ...x, expected: e.target.value }
                            : x,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            </fieldset>
          ))}
          <div aria-live="polite" className="test-results">
            {results.length > 0 && (
              <h3>
                Kết quả: {results.filter((r) => r.passed).length}/
                {results.length} ca đã chạy đạt
              </h3>
            )}
            {results.map((r, i) => (
              <article
                className={`case-result ${r.passed ? "pass" : "fail"}`}
                key={`${r.test.id}-${i}`}
              >
                <h4>
                  {r.passed ? "✓ Đạt" : "✕ Chưa đạt"} · {r.test.name}
                </h4>
                <p>{r.error ?? `${r.steps} bước thực thi`}</p>
                {!r.passed && r.test.note && (
                  <p className="lesson-hint">Ca này kiểm tra: {r.test.note}</p>
                )}
                {!r.passed && r.error && (
                  <p className="panel-note">{caseAdvice(r.error)}</p>
                )}
                {!r.passed && !r.error && (
                  <p>
                    Khác biệt đầu tiên trong output gốc: dòng{" "}
                    {outputDifference(r.test.expected, r.actual).line}, cột{" "}
                    {outputDifference(r.test.expected, r.actual).column}.
                  </p>
                )}
                <details>
                  <summary>Input và output thực tế</summary>
                  <pre>
                    Input: {JSON.stringify(r.test.input)}
                    {"\n"}Mong đợi: {JSON.stringify(r.test.expected)}
                    {"\n"}Thực tế: {JSON.stringify(r.actual)}
                  </pre>
                </details>
                <button
                  className="secondary"
                  disabled={running}
                  onClick={() => onVisualize(r.test.input)}
                >
                  Xem trực quan ca này
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
      {tab === "lessons" && (
        <div className="lesson-list">
          <p className="modal-intro">
            Tiến độ lưu trên thiết bị này:{" "}
            {lessons.filter((l) => progress[l.id]?.completed).length}/
            {lessons.length} bài hoàn thành. Mở đề để viết lời giải; dùng nút
            Chấm bài trong Bộ test case để kiểm tra bằng các ca chuẩn.
          </p>
          <div className="lesson-filters tool-row">
            <label>
              Tìm bài
              <input
                aria-label="Tìm bài tập"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                placeholder="BFS, vector, quy hoạch động…"
              />
            </label>
            <label>
              Chủ đề
              <select
                aria-label="Lọc chủ đề bài tập"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                <option value="">Tất cả chủ đề</option>
                {[...new Set(lessons.map((l) => l.stage))].sort().map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Tiến độ
              <select
                aria-label="Lọc tiến độ bài tập"
                value={completion}
                onChange={(e) => setCompletion(e.target.value)}
              >
                <option value="all">Tất cả</option>
                <option value="todo">Chưa hoàn thành</option>
                <option value="done">Đã hoàn thành</option>
              </select>
            </label>
          </div>
          {lessons
            .filter(
              (l) =>
                (!stage || l.stage === stage) &&
                `${l.title} ${l.prompt} ${l.stage}`
                  .toLocaleLowerCase("vi-VN")
                  .includes(lessonSearch.toLocaleLowerCase("vi-VN")) &&
                (completion === "all" ||
                  Boolean(progress[l.id]?.completed) ===
                    (completion === "done")),
            )
            .map((l) => (
              <article className="reference-card" key={l.id}>
                <span className="badge">{l.stage}</span>
                <h3>
                  {progress[l.id]?.completed ? "✓ " : ""}
                  {l.title}
                </h3>
                <p>{l.prompt}</p>
                <p className="panel-note">
                  {l.tests.length} ca chuẩn · {progress[l.id]?.attempts ?? 0}{" "}
                  lần chấm
                </p>
                <div className="tool-row">
                  <button
                    className="secondary"
                    disabled={running}
                    onClick={() => {
                      writeLocal("cv-active-lesson", l.id);
                      setActiveLesson(l.id);
                      updateCases(l.tests);
                      onLoad(l.starter, l.tests[0].input);
                    }}
                  >
                    Bắt đầu {l.title}
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      setHintCounts({
                        ...hintCounts,
                        [l.id]: Math.min(
                          (hintCounts[l.id] ?? 0) + 1,
                          l.hints.length,
                        ),
                      })
                    }
                  >
                    Gợi ý{" "}
                    {Math.min((hintCounts[l.id] ?? 0) + 1, l.hints.length)}/
                    {l.hints.length}
                  </button>
                </div>
                {l.hints.slice(0, hintCounts[l.id] ?? 0).map((h, i) => (
                  <p className="lesson-hint" key={i}>
                    {i + 1}. {h}
                  </p>
                ))}
                <details>
                  <summary>Xem lời giải tham khảo</summary>
                  <pre>{l.solution}</pre>
                  <button
                    className="secondary"
                    disabled={running}
                    onClick={() => onLoad(l.solution, l.tests[0].input)}
                  >
                    Mở lời giải {l.title}
                  </button>
                </details>
              </article>
            ))}
        </div>
      )}
      {tab === "compare" && <Comparison onLoad={onLoad} />}
      {tab === "graph" && <GraphLab onLoad={onLoad} />}
      {tab === "backup" && (
        <div className="backup-content">
          <RecoveryPanel />
          <StorageHealth />
          <h3>Giữ chủ động với dữ liệu của bạn</h3>
          <p>
            Code, bộ test và tiến độ lưu trong trình duyệt, không được đồng bộ
            lên GitHub. Xóa dữ liệu trình duyệt hoặc đổi thiết bị có thể làm mất
            chúng. Bản JSON chứa code cá nhân: hãy cất ở nơi bạn quản lý. Mục dữ
            liệu lỗi và kho bản gốc cần xuất riêng trong Phục hồi dữ liệu; không
            nằm trong JSON.
          </p>
          <button
            className="run-button"
            onClick={async () => {
              try {
                const text = JSON.stringify(await exportWorkspace(), null, 2);
                if (new Blob([text]).size > 32_000_000)
                  throw Error(
                    "Bản sao lưu vượt 32 MB; hãy xuất bớt phiên bản riêng.",
                  );
                downloadText(
                  `codevision-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  text,
                );
                writeLocal("cv-last-backup", new Date().toISOString());
                window.dispatchEvent(new Event("cv-backup"));
              } catch (e) {
                setMessage(
                  e instanceof Error ? e.message : "Không thể xuất dữ liệu.",
                );
              }
            }}
          >
            Xuất toàn bộ dữ liệu .json
          </button>
          <label className="backup-import">
            Khôi phục từ bản sao lưu
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Nhập bản sao lưu"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 32_000_000)
                    throw Error("Tệp vượt giới hạn 32 MB.");
                  await importWorkspace(JSON.parse(await file.text()));
                  window.location.reload();
                } catch (err) {
                  setMessage(
                    err instanceof Error ? err.message : "Không thể đọc tệp.",
                  );
                }
                e.target.value = "";
              }}
            />
          </label>
          <p className="panel-note">
            Khôi phục gộp code đã lưu, giữ bản nháp hiện tại thành một đoạn code
            và nạp lại trang. Tiến độ, bộ test và bản nháp trong tệp sẽ được áp
            dụng sau khi kiểm tra định dạng.
          </p>
          <HistoryPanel onLoad={onLoad} />
          <h3>Website có tồn tại lâu dài không?</h3>
          <p>
            Có thể duy trì nhiều năm với tài khoản/repository công khai và
            GitHub Pages còn hoạt động, trong hạn mức/chính sách của dịch vụ.
            Không cần bật máy cá nhân. Không có cam kết lưu trữ vĩnh viễn. Giữ
            bản mã nguồn, package-lock và bản xuất dữ liệu để có thể chuyển
            hosting.
          </p>
          <a
            className="doc-link"
            href="https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits"
            target="_blank"
            rel="noreferrer"
          >
            Giới hạn GitHub Pages
          </a>
        </div>
      )}
    </div>
  );
}
function caseAdvice(error: string) {
  if (/phạm vi|chỉ số/i.test(error))
    return "Kiểm tra điều kiện i < size(), mảng rỗng và chỉ số l/r trước khi truy cập.";
  if (/Thiếu dữ liệu|Input/i.test(error))
    return "Đọc đúng định dạng đề; phân biệt cin >> với getline và ký tự xuống dòng còn lại.";
  if (/Tràn số/i.test(error))
    return "Kiểm tra miền giá trị; dùng long long cho tổng hoặc tích lớn và chuyển kiểu trước phép nhân.";
  if (/giới hạn|vô hạn/i.test(error))
    return "Kiểm tra biến cập nhật và điều kiện dừng. Dùng input nhỏ để quan sát trước khi tăng kích thước.";
  if (/rỗng|empty/i.test(error))
    return "Kiểm tra empty() trước top/front/back/pop và trước giải tham chiếu iterator.";
  if (/iterator|tham chiếu/i.test(error))
    return "Thay đổi container có thể làm iterator/tham chiếu cũ mất hiệu lực; lấy lại sau thao tác.";
  return "Mở trực quan ca này để tìm bước lỗi; đối chiếu đề, input và vị trí báo lỗi trước khi sửa.";
}
function Comparison({
  onLoad,
}: {
  onLoad: (code: string, input: string) => void;
}) {
  const [data, setData] = useState("5 3 8 1 2"),
    [left, setLeft] = useState<Sorting>("bubble"),
    [right, setRight] = useState<Sorting>("merge"),
    [results, setResults] = useState<
      {
        kind: Sorting;
        comparisons: number;
        writes: number;
        output: string;
        code: string;
      }[]
    >([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
    };
  }, []);
  async function run() {
    const words = data.trim().split(/\s+/).filter(Boolean),
      numbers = words.map(Number);
    if (
      numbers.length > 16 ||
      words.some((w) => !/^[-+]?\d+$/.test(w)) ||
      numbers.some(
        (n) => !Number.isInteger(n) || n < -2147483648 || n > 2147483647,
      )
    ) {
      setError("Nhập tối đa 16 số nguyên int, cách nhau bởi khoảng trắng.");
      return;
    }
    setBusy(true);
    setError("");
    setResults([]);
    controller.current = new AbortController();
    try {
      for (const kind of [left, right]) {
        const code = comparisonCode(kind, numbers),
          r = await runCode(code, "", controller.current.signal);
        if (!alive.current) return;
        if (r.error) throw Error(r.error.message);
        const latest = (name: string) =>
          r.steps
            .flatMap((s) => s.variables)
            .filter((v) => v.name === name)
            .at(-1)?.value;
        setResults((xs) => [
          ...xs,
          {
            kind,
            comparisons: Number(latest("comparisons")),
            writes: Number(latest("writes")),
            output: r.steps.at(-1)?.output ?? "",
            code,
          },
        ]);
      }
    } catch (e) {
      if (alive.current)
        setError(e instanceof Error ? e.message : "Không thể so sánh.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  const max = Math.max(1, ...results.map((r) => r.comparisons));
  return (
    <div>
      <p className="modal-intro">
        Hai chương trình C++ chạy trên cùng một dãy. Bộ đếm trong code đếm so
        sánh phần tử và ghi vào dãy a; không dùng thời gian trình duyệt để kết
        luận thuật toán nào nhanh hơn.
      </p>
      <label>
        Dãy số
        <input
          className="full-input"
          aria-label="Dữ liệu so sánh"
          maxLength={220}
          value={data}
          disabled={busy}
          onChange={(e) => {
            setData(e.target.value);
            setResults([]);
          }}
        />
      </label>
      <div className="tool-row">
        {([left, right] as Sorting[]).map((v, i) => (
          <select
            key={i}
            aria-label={`Thuật toán ${i + 1}`}
            value={v}
            disabled={busy}
            onChange={(e) => {
              (i === 0 ? setLeft : setRight)(e.target.value as Sorting);
              setResults([]);
            }}
          >
            {Object.entries(sortingNames).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        ))}
        <button className="run-button" disabled={busy} onClick={run}>
          So sánh cùng dữ liệu
        </button>
        <button
          className="secondary"
          disabled={!busy}
          onClick={() => controller.current?.abort()}
        >
          Dừng so sánh
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="comparison-grid">
        {results.map((r, i) => (
          <article className="reference-card" key={i}>
            <h3>{sortingNames[r.kind]}</h3>
            <p>
              {r.comparisons} so sánh phần tử · {r.writes} lần ghi vào a
            </p>
            <div className="metric-track">
              <div style={{ width: `${(r.comparisons / max) * 100}%` }} />
            </div>
            <pre>{r.output || "Dãy rỗng"}</pre>
            <p className="panel-note">
              Độ phức tạp bài mẫu:{" "}
              {r.kind === "merge"
                ? "O(n log n), bộ nhớ phụ O(n)"
                : "O(n²), bộ nhớ phụ O(1)"}
              . Không suy luận Big O cho code tùy ý.
            </p>
            <details>
              <summary>Xem code và cách đếm</summary>
              <pre>{r.code}</pre>
            </details>
            <button className="secondary" onClick={() => onLoad(r.code, "")}>
              Mở {sortingNames[r.kind]} trong editor
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
