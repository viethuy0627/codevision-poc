import type { DataType } from "./types";
const numeric = new Set<DataType>([
  "int",
  "long long",
  "size_t",
  "float",
  "double",
  "bool",
  "char",
]);
export const integralType = (type: DataType) =>
  numeric.has(type) && type !== "float" && type !== "double";
export function commonType(a: DataType, b: DataType): DataType | undefined {
  if (
    a === b &&
    ![
      "void",
      "istream",
      "ostream",
      "initializer",
      "function",
      "iterator",
      "comparator",
    ].includes(a)
  )
    return a;
  if (!numeric.has(a) || !numeric.has(b)) return;
  return (
    (["double", "float", "size_t", "long long"] as DataType[]).find(
      (t) => a === t || b === t,
    ) ?? "int"
  );
}
