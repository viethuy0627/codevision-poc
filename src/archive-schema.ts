export interface Revision {
  id: string;
  createdAt: number;
  code: string;
  input: string;
  example: string;
  reason: string;
}
export interface RecoveryRecord {
  id: string;
  createdAt: number;
  key: string;
  raw: string;
  reason: string;
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.length <= max;
const header = (v: Record<string, unknown>) =>
  text(v.id, 100) &&
  typeof v.createdAt === "number" &&
  Number.isFinite(v.createdAt) &&
  v.createdAt >= 0;
export function isRevision(v: unknown): v is Revision {
  return (
    record(v) &&
    header(v) &&
    text(v.code, 1_000_000) &&
    text(v.input, 1_000_000) &&
    text(v.example, 80) &&
    text(v.reason, 200)
  );
}
export function isRecovery(v: unknown): v is RecoveryRecord {
  return (
    record(v) &&
    header(v) &&
    text(v.key, 500) &&
    text(v.raw, 32_000_000) &&
    text(v.reason, 500)
  );
}
export function serializeDamaged(value: unknown) {
  const seen = new WeakSet<object>();
  return (
    JSON.stringify(value, (_key, v: unknown) => {
      if (typeof v === "bigint") return { $bigint: v.toString() };
      if (v && typeof v === "object") {
        if (seen.has(v)) return "[circular reference]";
        seen.add(v);
      }
      return v;
    }) ?? String(value)
  );
}
