import type { ContainerKind, DataType } from "./types";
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
  "map",
  "set",
]);
export function containerKind(type: DataType): ContainerKind | undefined {
  return [...CONTAINERS].find((k) => type.startsWith(k + "<"));
}
export function templateArgs(type: string): DataType[] {
  const body = type.slice(type.indexOf("<") + 1, -1);
  const args: DataType[] = [];
  let depth = 0,
    start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === "<") depth++;
    if (body[i] === ">") depth--;
    if (body[i] === "," && depth === 0) {
      args.push(body.slice(start, i).trim() as DataType);
      start = i + 1;
    }
  }
  args.push(body.slice(start).trim() as DataType);
  return args;
}
export function isPair(type: string) {
  return type.startsWith("pair<");
}
export function compound(type: DataType) {
  return !!containerKind(type) || isPair(type);
}
export function heapIsMin(type: string) {
  return type.startsWith("priority_queue<") && /,greater</.test(type);
}
export function elementType(type: DataType): DataType {
  if (containerKind(type) === "map")
    return `pair<${templateArgs(type).join(",")}>`;
  return compound(type) ? templateArgs(type)[0] : type;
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
  "map",
  "set",
];
export const BUILTINS = new Set([
  "getline",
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
  "make_pair",
]);
export interface MethodSpec {
  min: number;
  max: number;
  result:
    | "void"
    | "element"
    | "size_t"
    | "bool"
    | "iterator"
    | "string"
    | "insert-result"
    | "int";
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
  if (kind === "map" || kind === "set") {
    if (common[name]) return common[name];
    if (name === "clear") return vector.clear;
    if (name === "begin" || name === "end") return vector[name];
    if (["find", "lower_bound", "upper_bound"].includes(name))
      return { min: 1, max: 1, result: "iterator" };
    if (name === "count") return { min: 1, max: 1, result: "size_t" };
    if (name === "erase")
      return { min: 1, max: 1, result: "size_t", mutates: true };
    if (name === "insert")
      return { min: 1, max: 1, result: "insert-result", mutates: true };
    if (kind === "map" && name === "at")
      return { min: 1, max: 1, result: "element", writable: true };
    return;
  }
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
