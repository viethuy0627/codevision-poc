import type { ContainerKind, DataType, ScalarType } from "./types";
export const SCALAR_TYPES = new Set([
  "int",
  "long",
  "size_t",
  "double",
  "float",
  "bool",
  "char",
  "string",
  "void",
  "auto",
]);
export const CONTAINERS = new Set<ContainerKind>([
  "vector",
  "stack",
  "queue",
  "priority_queue",
]);
export function containerKind(type: DataType): ContainerKind | undefined {
  return [...CONTAINERS].find((k) => type.startsWith(k + "<"));
}
export function elementType(type: DataType): ScalarType {
  return (
    containerKind(type) ? type.slice(type.indexOf("<") + 1, -1) : type
  ) as ScalarType;
}
export const STANDARD_HEADERS = [
  "iostream",
  "string",
  "algorithm",
  "vector",
  "stack",
  "queue",
  "numeric",
  "cmath",
  "functional",
  "utility",
  "cstddef",
  "climits",
  "bits/stdc++.h",
];
export const BUILTINS = new Set([
  "swap",
  "sort",
  "stable_sort",
  "reverse",
  "rotate",
  "fill",
  "count",
  "find",
  "lower_bound",
  "upper_bound",
  "binary_search",
  "accumulate",
  "iota",
  "min_element",
  "max_element",
  "is_sorted",
  "unique",
  "remove",
  "distance",
  "begin",
  "end",
  "min",
  "max",
  "abs",
  "sqrt",
  "pow",
  "gcd",
  "lcm",
]);
export interface MethodSpec {
  min: number;
  max: number;
  result: "void" | "element" | "size_t" | "bool" | "iterator" | "string";
  mutates?: boolean;
  writable?: boolean;
}
const common: Record<string, MethodSpec> = {
  size: { min: 0, max: 0, result: "size_t" },
  empty: { min: 0, max: 0, result: "bool" },
};
const vector: Record<string, MethodSpec> = {
  ...common,
  push_back: { min: 1, max: 1, result: "void", mutates: true },
  pop_back: { min: 0, max: 0, result: "void", mutates: true },
  front: { min: 0, max: 0, result: "element", writable: true },
  back: { min: 0, max: 0, result: "element", writable: true },
  at: { min: 1, max: 1, result: "element", writable: true },
  begin: { min: 0, max: 0, result: "iterator" },
  end: { min: 0, max: 0, result: "iterator" },
  clear: { min: 0, max: 0, result: "void", mutates: true },
  resize: { min: 1, max: 2, result: "void", mutates: true },
  reserve: { min: 1, max: 1, result: "void", mutates: true },
  capacity: { min: 0, max: 0, result: "size_t" },
  assign: { min: 2, max: 2, result: "void", mutates: true },
  insert: { min: 2, max: 2, result: "iterator", mutates: true },
  erase: { min: 1, max: 2, result: "iterator", mutates: true },
};
export function methodSpec(
  type: DataType,
  name: string,
): MethodSpec | undefined {
  const kind = containerKind(type);
  if (kind === "vector") return vector[name];
  if (kind) {
    if (common[name]) return common[name];
    if (name === "push")
      return { min: 1, max: 1, result: "void", mutates: true };
    if (name === "pop")
      return { min: 0, max: 0, result: "void", mutates: true };
    if ((kind === "stack" || kind === "priority_queue") && name === "top")
      return { min: 0, max: 0, result: "element", writable: kind === "stack" };
    if (kind === "queue" && (name === "front" || name === "back"))
      return { min: 0, max: 0, result: "element", writable: true };
    return;
  }
  if (type === "string")
    return (
      {
        size: common.size,
        length: common.size,
        empty: common.empty,
        front: vector.front,
        back: vector.back,
        at: vector.at,
        begin: vector.begin,
        end: vector.end,
        clear: vector.clear,
        push_back: vector.push_back,
        pop_back: vector.pop_back,
        substr: { min: 1, max: 2, result: "string" },
      } as Record<string, MethodSpec>
    )[name];
}
