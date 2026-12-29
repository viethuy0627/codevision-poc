import { displayValue } from "./display";
import { elementType } from "./engine/library";
import type { DataType, SnapshotValue } from "./engine/types";
import type { TraceStep, Variable } from "./engine/types";

export function ContainerView({
  variable,
  step,
}: {
  variable: Variable;
  step?: TraceStep;
}) {
  const values = variable.value as SnapshotValue[];
  const before = step?.before.find((v) => v.id === variable.id)?.value;
  const changed = (i: number) =>
    Array.isArray(before) && before[i] !== values[i];
  const text = (i: number) =>
    displayValue(
      values[i],
      elementType(
        variable.type.replace(/^const /, "").replace(/ &$/, "") as DataType,
      ),
    );
  const heapName = variable.heapOrder === "min" ? "Min heap" : "Max heap";
  const kind = variable.container;
  const heap = kind === "priority_queue";
  const stack = kind === "stack";
  const nodes = values.slice(0, 31);
  const levels = Math.max(1, Math.ceil(Math.log2(nodes.length + 1)));
  const width = Math.max(320, 2 ** (levels - 1) * 64);
  const point = (i: number) => {
    const level = Math.floor(Math.log2(i + 1));
    return {
      x: ((i - (2 ** level - 1) + 0.5) * width) / 2 ** level,
      y: 32 + level * 72,
    };
  };
  return (
    <section
      className={`container-visual ${stack ? "stack-visual" : heap ? "heap-visual" : "queue-visual"}`}
      aria-label={`${kind} ${variable.name}`}
    >
      <div className="array-label">
        <code>{variable.name}</code>
        <span>{variable.type}</span>
      </div>
      {!values.length ? (
        <div className="container-empty">Rỗng · size = 0</div>
      ) : heap ? (
        <div className="heap-scroll">
          <svg
            width={width}
            height={levels * 72}
            role="img"
            aria-label={`${heapName} ${variable.name}, top = ${text(0)}`}
          >
            {nodes.map(
              (_, i) =>
                i > 0 && (
                  <line
                    key={`edge-${i}`}
                    x1={point(Math.floor((i - 1) / 2)).x}
                    y1={point(Math.floor((i - 1) / 2)).y}
                    x2={point(i).x}
                    y2={point(i).y}
                  />
                ),
            )}
            {nodes.map((_, i) => (
              <g
                key={i}
                className={changed(i) ? "heap-node changed" : "heap-node"}
                transform={`translate(${point(i).x},${point(i).y})`}
              >
                <title>{`[${i}] = ${text(i)}${i === 0 ? " · top" : ""}`}</title>
                <circle r="24" />
                <text textAnchor="middle" dominantBaseline="central">
                  {text(i).length > 7 ? `${text(i).slice(0, 6)}…` : text(i)}
                </text>
                <text className="heap-index" textAnchor="middle" y="38">
                  {i === 0 ? "top" : `[${i}]`}
                </text>
              </g>
            ))}
          </svg>
        </div>
      ) : (
        <div
          className={`adapter-items ${stack ? "stack-items" : "queue-items"}`}
        >
          {(stack
            ? values.map((_, i) => i).reverse()
            : values.map((_, i) => i)
          ).map((i) => (
            <div
              key={i}
              className={`adapter-cell ${changed(i) ? "changed" : ""}`}
            >
              <span className="adapter-index">[{i}]</span>
              <strong>{text(i)}</strong>
              <small>
                {stack
                  ? i === values.length - 1
                    ? "← top"
                    : ""
                  : i === 0
                    ? "← front"
                    : i === values.length - 1
                      ? "back ←"
                      : ""}
              </small>
            </div>
          ))}
        </div>
      )}
      <div className="array-caption">
        size = {values.length} <span>·</span>{" "}
        {stack
          ? "LIFO · vào sau, ra trước"
          : heap
            ? `${heapName} · ${variable.heapOrder === "min" ? "nhỏ nhất" : "lớn nhất"} ở top`
            : "FIFO · vào trước, ra trước"}
      </div>
      {heap && values.length > 31 && (
        <p className="container-note">
          Cây hiển thị 31/{values.length} nút; bảng Biến bên dưới chứa toàn bộ
          dữ liệu.
        </p>
      )}
    </section>
  );
}
