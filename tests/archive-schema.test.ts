import { expect, it } from "vitest";
import {
  isRevision,
  isRecovery,
  serializeDamaged,
} from "../src/archive-schema";
const revision = {
  id: "a",
  createdAt: 1,
  code: "int main(){}",
  input: "",
  example: "bubble",
  reason: "test",
};
it("validates every history field before rendering or importing", () => {
  expect(isRevision(revision)).toBe(true);
  for (const value of [
    null,
    [],
    { ...revision, code: 42 },
    { ...revision, input: {} },
    { ...revision, createdAt: NaN },
    { ...revision, createdAt: -1 },
    { ...revision, reason: [] },
    { ...revision, id: 8 },
    { ...revision, example: "x".repeat(81) },
  ])
    expect(isRevision(value)).toBe(false);
});
it("validates recovery records independently of history", () => {
  expect(
    isRecovery({
      id: "a",
      createdAt: 1,
      key: "test",
      raw: "{}",
      reason: "bad data",
    }),
  ).toBe(true);
  expect(
    isRecovery({
      id: "a",
      createdAt: 1,
      key: "test",
      raw: 42,
      reason: "bad data",
    }),
  ).toBe(false);
});
it("can export unusual damaged records without crashing on bigint/cycles", () => {
  const value: { n: bigint; self?: unknown } = { n: 9n };
  value.self = value;
  const raw = serializeDamaged(value);
  expect(raw).toContain('"$bigint":"9"');
  expect(raw).toContain("circular reference");
});
