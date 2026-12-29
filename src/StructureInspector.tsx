import { readGraph, parentPath } from "./graph-model";
import {
  loadView,
  saveView,
  defaultView,
  type ViewSettings,
} from "./view-settings";
import { useState, useId, useRef, type ReactNode } from "react";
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
  const weighted = variable.type
    .replace(/\s/g, "")
    .includes("vector<vector<pair<");
  const profileKey = `${variable.scope}:${variable.name}:${variable.type}`;
  const [settings, setSettings] = useState(() => {
      const saved = loadView(profileKey);
      return weighted && saved === defaultView
        ? {
            ...saved,
            mode: "graph" as const,
            parent: "parent",
            visited: "settled",
            distance: "dist",
            source: "source",
            target: "",
          }
        : saved;
    }),
    [viewWarning, setViewWarning] = useState("");
  const { mode, link, right, root, visited, parent } = settings;
  const distance = settings.distance ?? "",
    source = settings.source ?? "",
    target = settings.target ?? "";
  const update = (change: Partial<ViewSettings>) => {
    const next = { ...settings, ...change };
    setSettings(next);
    setViewWarning(
      saveView(profileKey, next)
        ? ""
        : "Chưa lưu được thiết lập hình trên thiết bị.",
    );
  };
  const vars = step?.variables ?? [],
    arrays = vars.filter((v) => indices(v.value)),
    scalars = vars.filter(
      (v) => !Array.isArray(v.value) && Number.isInteger(Number(v.value)),
    ),
    nested =
      Array.isArray(variable.value) &&
      variable.value.every(
        (x) =>
          Array.isArray(x) &&
          (weighted
            ? x.every(
                (e) =>
                  Array.isArray(e) &&
                  e.length === 2 &&
                  e.every((n) => typeof n === "number" && Number.isFinite(n)),
              )
            : indices(x)),
      );
  const get = (name: string) =>
    arrays.find((v) => v.name === name)?.value as number[] | undefined;
  const rootIndex = root
    ? Number(scalars.find((v) => v.name === root)?.value ?? -1)
    : 0;
  const values = Array.isArray(variable.value) ? variable.value : [];
  const sourceIndex = source
    ? Number(scalars.find((v) => v.name === source)?.value ?? -1)
    : 0;
  const targetIndex =
    target !== ""
      ? Number(target)
      : Number(
          scalars.find((v) => v.name === "target")?.value ??
            Math.max(0, values.length - 1),
        );
  const path = parentPath(get(parent), sourceIndex, targetIndex, values.length),
    allEdges = readGraph(values, weighted).edges;
  const pathExists = path.nodes.every(
    (node, i) =>
      i === 0 ||
      allEdges.some((e) => e.from === path.nodes[i - 1] && e.to === node),
  );
  const pathNodes = pathExists ? path.nodes : [];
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
            update({
              mode: next,
              link: next === "tree" ? "left" : "next",
              root:
                next === "tree"
                  ? (scalars.find((v) => v.name === "root")?.name ?? "")
                  : next === "list"
                    ? (scalars.find((v) => v.name === "head")?.name ?? "")
                    : "",
            });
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
            <div className="structure-bindings">
              <label>
                Biến đánh dấu nút
                <select
                  aria-label="Biến đánh dấu nút"
                  value={visited}
                  onChange={(e) => update({ visited: e.target.value })}
                >
                  <option value="">Không tô theo visited</option>
                  {options}
                </select>
              </label>
              <label>
                Mảng cha (đường đã khám phá)
                <select
                  aria-label="Mảng cha của đồ thị"
                  value={parent}
                  onChange={(e) => update({ parent: e.target.value })}
                >
                  <option value="">Không tô cây cha</option>
                  {options}
                </select>
              </label>
              <label>
                Khoảng cách
                <select
                  aria-label="Mảng khoảng cách"
                  value={distance}
                  onChange={(e) => update({ distance: e.target.value })}
                >
                  <option value="">Không hiện khoảng cách</option>
                  {options}
                </select>
              </label>
              <label>
                Biến nguồn
                <select
                  aria-label="Biến nguồn đồ thị"
                  value={source}
                  onChange={(e) => update({ source: e.target.value })}
                >
                  <option value="">Chỉ số 0</option>
                  {scalars.map((v) => (
                    <option key={v.id} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Đích xem đường
                <select
                  aria-label="Đích xem đường"
                  value={String(targetIndex)}
                  onChange={(e) => update({ target: e.target.value })}
                >
                  {values.slice(0, 20).map((_, i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <div className="structure-bindings">
              <label>
                {mode === "tree" ? "Left" : "Next"}
                <select
                  aria-label="Mảng liên kết trái hoặc next"
                  value={link}
                  onChange={(e) => update({ link: e.target.value })}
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
                    onChange={(e) => update({ right: e.target.value })}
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
                  onChange={(e) => update({ root: e.target.value })}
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
          {viewWarning && <p role="status">{viewWarning}</p>}

          <StructureDiagram
            key={mode}
            weighted={weighted}
            distance={get(distance)}
            path={pathNodes}
            parent={get(parent)}
            activeEdges={
              step?.accesses.flatMap((a) => {
                const match = a.name.match(
                  new RegExp("^" + variable.name + "\\[(\\d+)\\]$"),
                );
                if (!match || a.mode !== "read") return [];
                const u = Number(match[1]),
                  row = variable.value as number[][];
                return Array.isArray(row[u]) &&
                  Number.isInteger(
                    weighted
                      ? (row[u][a.index] as unknown as number[])?.[0]
                      : row[u][a.index],
                  )
                  ? [
                      [
                        u,
                        weighted
                          ? (row[u][a.index] as unknown as number[])[0]
                          : row[u][a.index],
                      ] as [number, number],
                    ]
                  : [];
              }) ?? []
            }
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
          {mode === "graph" && (
            <p className="graph-path-summary" role="status">
              {pathExists
                ? path.message
                : "Có cạnh cha không nằm trong danh sách kề."}
              {pathNodes.length > 0 ? `: ${pathNodes.join(" → ")}` : ""}
              {pathNodes.length > 0 &&
              get(distance)?.[targetIndex] !== undefined
                ? ` · Khoảng cách: ${get(distance)![targetIndex]}`
                : ""}
            </p>
          )}
          <p className="panel-note">
            {mode === "graph"
              ? "Mỗi hàng là danh sách chỉ số nút kề; mũi tên phản ánh cạnh trong dữ liệu. Chọn biến visited để tô trạng thái thực thi."
              : "Mô hình liên kết bằng chỉ số: -1 là rỗng. Nhãn nút lấy từ mảng đang xem; liên kết và gốc lấy từ các biến bạn chọn trong snapshot hiện tại, không phải địa chỉ con trỏ C++."}{" "}
            Kéo nền để di chuyển, kéo nút để chỉnh bố cục; nút có focus dùng
            phím mũi tên. Cạnh vàng là phần tử danh sách kề vừa được đọc; cạnh
            xanh theo mảng cha bạn chọn. Cuộn khung để xem hết hình. Tối đa 20
            nút được hiển thị; dữ liệu đầy đủ ở bảng Biến.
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
  parent,
  activeEdges,
  weighted = false,
  distance,
  path = [],
}: {
  mode: Exclude<Mode, "data">;
  values: SnapshotValue[];
  link?: number[];
  right?: number[];
  root: number;
  visited?: number[];
  active: number[];
  parent?: number[];
  activeEdges: [number, number][];
  weighted?: boolean;
  distance?: number[];
  path?: number[];
}) {
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [overrides, setOverrides] = useState<
      Record<number, { x: number; y: number }>
    >({});
  const svgRef = useRef<SVGSVGElement>(null),
    markerId = useId().replace(/:/g, "");
  const drag = useRef<{
    node?: number;
    clientX: number;
    clientY: number;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);
  const n = Math.min(20, values.length),
    nodes: number[] = [],
    edges: [number, number, number?][] = [],
    positions = new Map<number, { x: number; y: number }>();
  let warning = "",
    width = 360,
    height = 300;
  if (mode === "graph") {
    const radius = Math.max(110, n * 10.5);
    width = height = radius * 2 + 140;
    const graph = readGraph(values, weighted);
    warning = graph.warning;
    edges.push(
      ...graph.edges
        .filter((e) => e.from < n && e.to < n)
        .slice(0, 80)
        .map((e) => [e.from, e.to, e.weight] as [number, number, number?]),
    );
    for (let i = 0; i < n; i++) {
      nodes.push(i);
      positions.set(i, {
        x:
          width / 2 +
          radius * Math.cos((2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2),
        y:
          height / 2 +
          radius * Math.sin((2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2),
      });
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
  for (const i of nodes) if (overrides[i]) positions.set(i, overrides[i]);
  return (
    <>
      <div className="tool-row diagram-controls">
        <button
          className="secondary"
          aria-label="Thu nhỏ hình"
          disabled={zoom <= 0.5}
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
        >
          −
        </button>
        <output aria-label="Mức phóng hình">{Math.round(zoom * 100)}%</output>
        <button
          className="secondary"
          aria-label="Phóng to hình"
          disabled={zoom >= 3}
          onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
        >
          +
        </button>
        <button
          className="secondary"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
            setOverrides({});
          }}
        >
          Đặt lại hình
        </button>
      </div>
      <div className="diagram-scroll">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          viewBox={`${pan.x} ${pan.y} ${width / zoom} ${height / zoom}`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const node = (e.target as Element).closest("[data-node]");
            const id = node
              ? Number(node.getAttribute("data-node"))
              : undefined;
            const p = id === undefined ? pan : positions.get(id)!;
            drag.current = {
              node: id,
              clientX: e.clientX,
              clientY: e.clientY,
              x: p.x,
              y: p.y,
              scaleX: width / zoom / rect.width,
              scaleY: height / zoom / rect.height,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = (e.clientX - d.clientX) * d.scaleX,
              dy = (e.clientY - d.clientY) * d.scaleY;
            if (d.node === undefined) setPan({ x: d.x - dx, y: d.y - dy });
            else
              setOverrides((v) => ({
                ...v,
                [d.node!]: { x: d.x + dx, y: d.y + dy },
              }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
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
              id={`arrow-${markerId}`}
              markerWidth="8"
              markerHeight="8"
              refX="30"
              markerUnits="userSpaceOnUse"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L7,3 z" />
            </marker>
            <marker
              id={`loop-${markerId}`}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="3"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0,0 L0,6 L7,3 z" />
            </marker>
          </defs>
          {edges.map(([a, b, w], i) => {
            const p = positions.get(a),
              q = positions.get(b);
            const parallel =
              weighted &&
              a !== b &&
              edges.some(
                ([u, v], j) =>
                  j !== i && ((u === a && v === b) || (u === b && v === a)),
              );
            const rank = edges
              .slice(0, i)
              .filter(([u, v]) => u === a && v === b).length;
            const length = p && q ? Math.hypot(q.x - p.x, q.y - p.y) || 1 : 1;
            const cx =
              p && q
                ? (p.x + q.x) / 2 - ((q.y - p.y) / length) * (22 + rank * 18)
                : 0;
            const cy =
              p && q
                ? (p.y + q.y) / 2 + ((q.x - p.x) / length) * (22 + rank * 18)
                : 0;
            return p && q ? (
              <g key={i}>
                <path
                  d={
                    a === b
                      ? `M${p.x - 16},${p.y - 16} C${p.x - 65},${p.y - 75} ${p.x + 65},${p.y - 75} ${p.x + 16},${p.y - 16}`
                      : parallel
                        ? `M${p.x},${p.y} Q${cx},${cy} ${q.x},${q.y}`
                        : `M${p.x},${p.y} L${q.x},${q.y}`
                  }
                  className={`diagram-edge ${parent?.[b] === a ? "parent-edge" : ""} ${path.some((v, k) => k > 0 && v === b && path[k - 1] === a) && (w === undefined || !distance || distance[a] + w === distance[b]) ? "path-edge" : ""} ${activeEdges.some(([u, v]) => u === a && v === b) ? "active-edge" : ""}`}
                  data-edge={`${a}-${b}`}
                  markerEnd={`url(#${a === b ? "loop" : "arrow"}-${markerId})`}
                />
                {w !== undefined && (
                  <text
                    className="edge-weight"
                    x={
                      a === b
                        ? p.x
                        : parallel
                          ? (p.x + 2 * cx + q.x) / 4 + 7
                          : (p.x + q.x) / 2 + 7
                    }
                    y={
                      a === b
                        ? p.y - 55
                        : parallel
                          ? (p.y + 2 * cy + q.y) / 4 - 7
                          : (p.y + q.y) / 2 - 7
                    }
                  >
                    {w}
                  </text>
                )}
              </g>
            ) : null;
          })}
          {nodes.map((i) => {
            const p = positions.get(i)!;
            const text = mode === "graph" ? String(i) : String(values[i]);
            return (
              <g
                key={i}
                data-node={i}
                tabIndex={0}
                role="button"
                aria-label={`Di chuyển nút ${i}`}
                onKeyDown={(e) => {
                  if (
                    ![
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  setOverrides((v) => ({
                    ...v,
                    [i]: {
                      x:
                        p.x +
                        (e.key === "ArrowRight"
                          ? 10
                          : e.key === "ArrowLeft"
                            ? -10
                            : 0),
                      y:
                        p.y +
                        (e.key === "ArrowDown"
                          ? 10
                          : e.key === "ArrowUp"
                            ? -10
                            : 0),
                    },
                  }));
                }}
                transform={`translate(${p.x},${p.y})`}
                className={`diagram-node ${path.includes(i) ? "on-path" : ""} ${visited?.[i] ? "visited" : ""} ${active.includes(i) ? "active" : ""}`}
              >
                <title>{`[${i}] = ${mode === "graph" ? JSON.stringify(values[i]) : text}`}</title>
                <circle r="23" />
                <text textAnchor="middle" dominantBaseline="central">
                  {text.length > 6 ? text.slice(0, 5) + "…" : text}
                </text>
                {mode === "graph" && distance?.[i] !== undefined && (
                  <text className="node-index" y="39" textAnchor="middle">
                    d={distance[i]}
                  </text>
                )}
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
