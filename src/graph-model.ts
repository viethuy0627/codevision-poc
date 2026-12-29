import type { SnapshotValue } from "./engine/types";
export interface GraphEdge {
  from: number;
  to: number;
  weight?: number;
}
export function readGraph(values: SnapshotValue[], weighted: boolean) {
  const edges: GraphEdge[] = [],
    warnings: string[] = [];
  for (let u = 0; u < values.length; u++) {
    const row = values[u];
    if (!Array.isArray(row)) {
      warnings.push("Mỗi hàng cần là danh sách kề.");
      continue;
    }
    for (const item of row) {
      const to = weighted && Array.isArray(item) ? item[0] : item;
      const weight = weighted && Array.isArray(item) ? item[1] : undefined;
      if (
        typeof to !== "number" ||
        !Number.isInteger(to) ||
        to < 0 ||
        to >= values.length
      ) {
        warnings.push("Có chỉ số cạnh ngoài phạm vi.");
        continue;
      }
      if (
        weighted &&
        (typeof weight !== "number" ||
          !Number.isFinite(weight) ||
          !Array.isArray(item) ||
          item.length !== 2)
      ) {
        warnings.push("Cạnh có trọng số cần pair<đỉnh, trọng số> kiểu số.");
        continue;
      }
      edges.push({ from: u, to, weight: weight as number | undefined });
    }
  }
  return { edges, warning: [...new Set(warnings)].join(" ") };
}
export function parentPath(
  parent: number[] | undefined,
  source: number,
  target: number,
  count: number,
) {
  if (!parent)
    return {
      nodes: [] as number[],
      message: "Chọn mảng cha để xem đường ở snapshot hiện tại.",
    };
  if (
    !Number.isInteger(source) ||
    !Number.isInteger(target) ||
    source < 0 ||
    target < 0 ||
    source >= count ||
    target >= count
  )
    return { nodes: [], message: "Nguồn hoặc đích ngoài phạm vi." };
  const nodes: number[] = [],
    seen = new Set<number>();
  let v = target;
  for (let i = 0; i <= count; i++) {
    if (!Number.isInteger(v) || v < 0 || v >= count)
      return {
        nodes: [],
        message: "Chưa có đường cha nối đích về nguồn ở bước này.",
      };
    if (seen.has(v))
      return {
        nodes: [],
        message: "Mảng cha có chu trình; chưa thể xác định đường.",
      };
    seen.add(v);
    nodes.push(v);
    if (v === source)
      return {
        nodes: nodes.reverse(),
        message: "Đường theo mảng cha ở snapshot hiện tại",
      };
    v = parent[v] ?? -1;
  }
  return { nodes: [], message: "Đường cha vượt giới hạn nút." };
}
