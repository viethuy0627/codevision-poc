import type { DataType, SnapshotValue } from "./engine/types";
import {
  containerKind,
  elementType,
  isPair,
  templateArgs,
} from "./engine/library";
export function displayValue(value: SnapshotValue, type = ""): string {
  const base = type
    .replace(/^const\s+/, "")
    .replace(/\s*&$/, "")
    .replace(/\[\d+\]$/, "") as DataType;
  if (value === null) return "?";
  if (Array.isArray(value))
    return `[${value.map((v, i) => displayValue(v, isPair(base) ? templateArgs(base)[i] : containerKind(base) ? elementType(base) : base)).join(", ")}]`;
  if (
    typeof value === "string" &&
    !["long long", "size_t", "iterator"].includes(base)
  )
    return JSON.stringify(value);
  return String(value);
}
