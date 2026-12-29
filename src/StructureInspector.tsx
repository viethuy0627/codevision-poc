import { useState, type ReactNode } from "react";
import type { Variable, TraceStep, SnapshotValue } from "./engine/types";
type Mode = "data" | "graph" | "list" | "tree";
const indices = (v: SnapshotValue) =>
  Array.isArray(v) &&
  v.every((x) => typeof x === "number" && Number.isInteger(x));
export function StructureInspector({
  variable,
  step,
  children,
}: {
  variable: Variable;
  step?: TraceStep;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("data"),
    [link, setLink] = useState("next"),
    [right, setRight] = useState("right"),
    [root, setRoot] = useState(""),
    [visited, setVisited] = useState("");
  const vars = step?.variables ?? [],
    arrays = vars.filter((v) => indices(v.value)),
    scalars = vars.filter(
      (v) => !Array.isArray(v.value) && Number.isInteger(Number(v.value)),
    ),
    nested =
      Array.isArray(variable.value) &&
      variable.value.every((x) => Array.isArray(x) && indices(x));
  const get = (name: string) =>
    arrays.find((v) => v.name === name)?.value as number[] | undefined;
  const rootIndex = root
    ? Number(scalars.find((v) => v.name === root)?.value ?? -1)
    : 0;
  const options = arrays.map((v) => (
    <option key={v.id} value={v.name}>
      {v.name}
    </option>
  ));
  return (
    <div className="structure-inspector">
      <label className="visual-mode">
        Chế độ hình{" "}
        <select
          aria-label="Chế độ hình cấu trúc"
          value={mode}
          onChange={(e) => {
            const next = e.target.value as Mode;
            setMode(next);
            setLink(next === "tree" ? "left" : "next");
            setRoot(
              next === "tree"
                ? (scalars.find((v) => v.name === "root")?.name ?? "")
                : next === "list"
                  ? (scalars.find((v) => v.name === "head")?.name ?? "")
                  : "",
            );
          }}
        >
          <option value="data">Dữ liệu</option>
          <option value="graph" disabled={!nested}>
            Đồ thị · danh sách kề
          </option>
          <option value="list" disabled={!indices(variable.value)}>
            Linked list · chỉ số
          </option>
          <option value="tree" disabled={!indices(variable.value)}>
            Cây · left/right
          </option>
        </select>
      </label>
      {mode === "data" ? (
        children
      ) : (
        <>
          {mode === "graph" ? (
            <label>
              Biến đánh dấu nút
              <select
                aria-label="Biến đánh dấu nút"
                value={visited}
                onChange={(e) => setVisited(e.target.value)}
              >
                <option value="">Không tô theo visited</option>
                {options}
              </select>
            </label>
          ) : (
            <div className="structure-bindings">
              <label>
                {mode === "tree" ? "Left" : "Next"}
                <select
                  aria-label="Mảng liên kết trái hoặc next"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                >
                  <option value="">Chọn mảng</option>
                  {options}
                </select>
              </label>
              {mode === "tree" && (
                <label>
                  Right
                  <select
                    aria-label="Mảng liên kết phải"
                    value={right}
                    onChange={(e) => setRight(e.target.value)}
                  >
                    <option value="">Chọn mảng</option>
                    {options}
                  </select>
                </label>
              )}
              <label>
                {mode === "tree" ? "Root" : "Head"}
                <select
                  aria-label="Biến gốc cấu trúc"
                  value={root}
                  onChange={(e) => setRoot(e.target.value)}
                >
                  <option value="">Chỉ số 0</option>
                  {scalars.map((v) => (
                    <option key={v.id} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <StructureDiagram
            mode={mode}
            values={variable.value as SnapshotValue[]}
            link={get(link)}
            right={get(right)}
            root={rootIndex}
            visited={get(visited)}
            active={
              step?.accesses
                .filter((a) => a.name === variable.name)
                .map((a) => a.index) ?? []
            }
          />
          <p className="panel-note">
            {mode === "graph"
              ? "Mỗi hàng là danh sách chỉ số nút kề; mũi tên phản ánh cạnh trong dữ liệu. Chọn biến visited để tô trạng thái thực thi."
              : "Mô hình liên kết bằng chỉ số: -1 là rỗng. Nhãn nút lấy từ mảng đang xem; liên kết và gốc lấy từ các biến bạn chọn trong snapshot hiện tại, không phải địa chỉ con trỏ C++."}{" "}
            Tối đa 20 nút được hiển thị; dữ liệu đầy đủ ở bảng Biến.
          </p>
        </>
      )}
    </div>
  );
}
function StructureDiagram({
  mode,
  values,
  link,
  right,
  root,
  visited,
  active,
}: {
  mode: Exclude<Mode, "data">;
  values: SnapshotValue[];
  link?: number[];
  right?: number[];
  root: number;
  visited?: number[];
  active: number[];
}) {
  const n = Math.min(20, values.length),
    nodes: number[] = [],
    edges: [number, number][] = [],
    positions = new Map<number, { x: number; y: number }>();
  let warning = "",
    width = 360,
    height = 300;
  if (mode === "graph") {
    for (let i = 0; i < n; i++) {
      nodes.push(i);
      positions.set(i, {
        x:
          180 +
          125 * Math.cos((2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2),
        y:
          150 +
          115 * Math.sin((2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2),
      });
      if (Array.isArray(values[i]))
        for (const neighbor of values[i] as SnapshotValue[]) {
          if (
            typeof neighbor !== "number" ||
            neighbor < 0 ||
            neighbor >= values.length
          ) {
            warning = "Có chỉ số cạnh ngoài phạm vi.";
            continue;
          }
          if (neighbor < n && edges.length < 80) edges.push([i, neighbor]);
        }
    }
  } else if (!link || (mode === "tree" && !right)) {
    warning = "Chọn đủ mảng liên kết để xem hình.";
  } else if (root !== -1) {
    const seen = new Set<number>();
    let order = 0,
      maxDepth = 0;
    const walk = (i: number, depth: number) => {
      if (i === -1) return;
      if (!Number.isInteger(i) || i < 0 || i >= values.length) {
        warning = "Có liên kết ngoài phạm vi.";
        return;
      }
      if (seen.has(i)) {
        warning = "Có chu trình hoặc một nút được liên kết lại.";
        return;
      }
      if (nodes.length >= 20) {
        warning = "Hình đã giới hạn 20 nút.";
        return;
      }
      seen.add(i);
      nodes.push(i);
      maxDepth = Math.max(maxDepth, depth);
      if (mode === "tree") {
        const l = link[i] ?? -1,
          r = right![i] ?? -1;
        if (l !== -1) {
          edges.push([i, l]);
          walk(l, depth + 1);
        }
        positions.set(i, { x: 32 + order++ * 65, y: 32 + depth * 76 });
        if (r !== -1) {
          edges.push([i, r]);
          walk(r, depth + 1);
        }
      } else {
        positions.set(i, { x: 40 + order++ * 100, y: 70 });
        const next = link[i] ?? -1;
        if (next !== -1) {
          edges.push([i, next]);
          walk(next, depth + 1);
        }
      }
    };
    walk(root, 0);
    width = Math.max(360, order * (mode === "tree" ? 65 : 100) + 30);
    height = mode === "tree" ? maxDepth * 76 + 95 : 145;
  }
  return (
    <>
      <div className="diagram-scroll">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={
            mode === "graph"
              ? "Đồ thị từ danh sách kề"
              : mode === "tree"
                ? "Cây liên kết theo chỉ số"
                : "Linked list theo chỉ số"
          }
        >
          <defs>
            <marker
              id={`arrow-${mode}`}
              markerWidth="8"
              markerHeight="8"
              refX="25"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L7,3 z" />
            </marker>
          </defs>
          {edges.map(([a, b], i) => {
            const p = positions.get(a),
              q = positions.get(b);
            return p && q ? (
              <line
                key={i}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                markerEnd={`url(#arrow-${mode})`}
              />
            ) : null;
          })}
          {nodes.map((i) => {
            const p = positions.get(i)!;
            const text = mode === "graph" ? String(i) : String(values[i]);
            return (
              <g
                key={i}
                transform={`translate(${p.x},${p.y})`}
                className={`diagram-node ${visited?.[i] ? "visited" : ""} ${active.includes(i) ? "active" : ""}`}
              >
                <title>{`[${i}] = ${mode === "graph" ? JSON.stringify(values[i]) : text}`}</title>
                <circle r="23" />
                <text textAnchor="middle" dominantBaseline="central">
                  {text.length > 6 ? text.slice(0, 5) + "…" : text}
                </text>
                {mode !== "graph" && (
                  <text className="node-index" y="39" textAnchor="middle">
                    [{i}]{i === root ? " · gốc" : ""}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {!nodes.length && (
        <p className="panel-note">
          Cấu trúc rỗng hoặc chưa có liên kết hợp lệ.
        </p>
      )}
      {values.length > 20 && mode === "graph" && (
        <p className="panel-note">
          Đang hiển thị 20/{values.length} nút, tối đa 80 cạnh.
        </p>
      )}
      {warning && (
        <p role="status" className="tool-message">
          {warning}
        </p>
      )}
    </>
  );
}
