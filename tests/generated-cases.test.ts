import { expect, it } from "vitest";
import { lessons } from "../src/learning";
import { generatedCases } from "../src/lesson-cases";
it("keeps 200 reproducible distinct tests within the per-suite limit", () => {
  expect(lessons.flatMap((l) => l.tests)).toHaveLength(200);
  for (const l of lessons) {
    expect(l.tests).toHaveLength(8);
    expect(new Set(l.tests.map((t) => t.input)).size).toBe(8);
    expect(l.tests.slice(3)).toEqual(generatedCases(l.id, l.tests.slice(0, 3)));
  }
});
