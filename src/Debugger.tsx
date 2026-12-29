import { useState } from "react";
import { debugTarget, prediction, type DebugMode } from "./debug";
import type { TraceStep } from "./engine/types";
export function Debugger({
  steps,
  index,
  breakpoints,
  onBreakpoints,
  cursorLine,
  onJump,
}: {
  steps: TraceStep[];
  index: number;
  breakpoints: number[];
  onBreakpoints: (lines: number[]) => void;
  cursorLine: number;
  onJump: (i: number) => void;
}) {
  const [line, setLine] = useState(1),
    [watches, setWatches] = useState<string[]>([]),
    [predict, setPredict] = useState(false);
  const step = steps[index];
  const go = (mode: DebugMode) =>
    onJump(debugTarget(steps, index, mode, breakpoints));
  return (
    <details className="debug-tools">
      <summary>
        Debug &amp; dự đoán <span>{breakpoints.length} điểm dừng</span>
      </summary>
      <div className="debug-content">
        <p className="panel-note">
          Debug trên lịch sử thực thi thật. Điểm dừng tạm dừng phát lại; chương
          trình được chạy trong Worker để tạo lịch sử trước. Chỉnh sửa code sẽ
          xóa điểm dừng cũ.
        </p>
        <div className="tool-row">
          <button
            className="secondary"
            disabled={!steps.length}
            onClick={() => go("into")}
          >
            Bước vào hàm
          </button>
          <button
            className="secondary"
            disabled={!steps.length}
            onClick={() => go("over")}
          >
            Bước qua hàm
          </button>
          <button
            className="secondary"
            disabled={!step?.stack.length}
            onClick={() => go("out")}
          >
            Thoát hàm
          </button>
          <button
            className="secondary"
            disabled={!steps.length}
            onClick={() => go("continue")}
          >
            Tới điểm dừng
          </button>
        </div>
        <div className="tool-row">
          <label>
            Dòng{" "}
            <input
              type="number"
              min="1"
              aria-label="Dòng muốn đến"
              value={line}
              onChange={(e) => setLine(Number(e.target.value))}
            />
          </label>
          <button
            className="secondary"
            disabled={!steps.some((s) => s.line === line)}
            onClick={() =>
              onJump(
                steps.findIndex((s, i) => i > index && s.line === line) >= 0
                  ? steps.findIndex((s, i) => i > index && s.line === line)
                  : steps.findIndex((s) => s.line === line),
              )
            }
          >
            Chạy tới dòng
          </button>
          <button
            className="secondary"
            onClick={() =>
              onBreakpoints(
                breakpoints.includes(cursorLine)
                  ? breakpoints.filter((l) => l !== cursorLine)
                  : [...breakpoints, cursorLine].sort((a, b) => a - b),
              )
            }
          >
            Đặt/bỏ điểm dừng dòng {cursorLine}
          </button>
        </div>
        <div className="breakpoint-list">
          {breakpoints.map((l) => (
            <button
              key={l}
              onClick={() => onBreakpoints(breakpoints.filter((x) => x !== l))}
              aria-label={`Bỏ điểm dừng dòng ${l}`}
            >
              ● Dòng {l} ×
            </button>
          ))}
        </div>
        <fieldset className="watch-picker">
          <legend>Theo dõi biến</legend>
          {[...new Set(step?.variables.map((v) => v.name) ?? [])].map(
            (name) => (
              <label key={name}>
                <input
                  type="checkbox"
                  checked={watches.includes(name)}
                  onChange={() =>
                    setWatches(
                      watches.includes(name)
                        ? watches.filter((n) => n !== name)
                        : [...watches, name],
                    )
                  }
                />
                {name}
              </label>
            ),
          )}
          {!step?.variables.length && (
            <span className="panel-note">
              Tiến tới bước khai báo để chọn biến.
            </span>
          )}
        </fieldset>
        {watches.length > 0 && (
          <div className="watch-values">
            {watches.map((name) => (
              <div key={name}>
                <code>{name}</code>
                <span>
                  {step?.variables
                    .filter((v) => v.name === name)
                    .map((v) => `${v.scope}: ${JSON.stringify(v.value)}`)
                    .join(" · ") || "Ngoài phạm vi"}
                </span>
              </div>
            ))}
          </div>
        )}
        <label className="prediction-toggle">
          <input
            type="checkbox"
            checked={predict}
            onChange={(e) => setPredict(e.target.checked)}
          />
          Đoán giá trị ở bước thay đổi tiếp theo
        </label>
        {predict && (
          <Prediction
            key={`${index}-${steps.length}`}
            steps={steps}
            index={index}
            onJump={onJump}
          />
        )}
      </div>
    </details>
  );
}
function Prediction({
  steps,
  index,
  onJump,
}: {
  steps: TraceStep[];
  index: number;
  onJump: (i: number) => void;
}) {
  const q = prediction(steps, index),
    [answer, setAnswer] = useState(""),
    [checked, setChecked] = useState(false);
  if (!q)
    return (
      <p className="panel-note">
        Không còn bước thay đổi biến để dự đoán. Quay về bước trước và thử lại.
      </p>
    );
  const correct =
    typeof q.variable.value === "string" &&
    !/long long|size_t/.test(q.variable.type)
      ? answer === q.answer
      : Array.isArray(q.variable.value)
        ? (() => {
            try {
              return JSON.stringify(JSON.parse(answer)) === q.answer;
            } catch {
              return false;
            }
          })()
        : answer.trim() === q.answer;
  return (
    <div className="prediction-box">
      <strong>
        Sau bước {q.index + 1} (dòng {q.step.line}), {q.variable.name} sẽ bằng
        bao nhiêu?
      </strong>
      <p className="panel-note">
        Nhập số, nội dung chuỗi không có dấu nháy, hoặc mảng dạng [1,2].
      </p>
      <div className="tool-row">
        <input
          aria-label="Giá trị dự đoán"
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
            setChecked(false);
          }}
        />
        <button className="secondary" onClick={() => setChecked(true)}>
          Kiểm tra dự đoán
        </button>
      </div>
      {checked && (
        <div role="status">
          <p>
            {correct ? "Chính xác!" : "Chưa đúng."} Kết quả:{" "}
            <code>{q.answer}</code>
          </p>
          <p>{q.step.explanation}</p>
          <button className="secondary" onClick={() => onJump(q.index)}>
            Xem bước này
          </button>
        </div>
      )}
    </div>
  );
}
