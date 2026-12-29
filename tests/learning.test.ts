import { describe, it, expect, vi, afterEach } from "vitest";
import { EditorState } from "@codemirror/state";
import { CompletionContext } from "@codemirror/autocomplete";
import { cppCompletion } from "../src/completion";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
import {
  comparisonCode,
  lessons,
  sortingNames,
  type Sorting,
} from "../src/learning";
import { debugTarget, prediction, hitsBreakpoint } from "../src/debug";
import {
  makeBackup,
  restoreBackup,
  validateBackup,
  normalizeOutput,
  outputDifference,
} from "../src/workspace";
afterEach(() => vi.unstubAllGlobals());
describe("learning programs", () => {
  for (const l of lessons)
    it(`lesson ${l.id}`, () => {
      expect(analyzeSource(l.starter)).toEqual([]);
      expect(analyzeSource(l.solution)).toEqual([]);
      for (const test of l.tests) {
        const r = cppAdapter.execute(l.solution, test.input);
        expect(r.error).toBeUndefined();
        expect(normalizeOutput(r.steps.at(-1)?.output ?? "", true)).toBe(
          normalizeOutput(test.expected, true),
        );
      }
    });
  for (const kind of Object.keys(sortingNames) as Sorting[])
    it(`comparison ${kind}`, () => {
      for (const values of [
        [],
        [1],
        [3, -2, 3, 0, 1],
        [9, 1, 8, 2, 7, 3, 6, 4, 5, 0],
        Array.from({ length: 10 }, (_, i) => 10 - i),
      ]) {
        const code = comparisonCode(kind, values),
          r = cppAdapter.execute(code, "");
        expect(r.error).toBeUndefined();
        expect(analyzeSource(code)).toEqual([]);
        expect(normalizeOutput(r.steps.at(-1)?.output ?? "", true)).toBe(
          [...values].sort((a, b) => a - b).join(" "),
        );
        const end = r.steps.at(-1)!;
        expect(
          Number(end.variables.find((v) => v.name === "comparisons")?.value),
        ).toBeGreaterThanOrEqual(0);
      }
    });
  it("counts element comparisons and writes explicitly", () => {
    const r = cppAdapter.execute(comparisonCode("bubble", [1, 2, 3]), "");
    expect(
      r.steps.at(-1)?.variables.find((v) => v.name === "comparisons")?.value,
    ).toBe(3);
    expect(
      r.steps.at(-1)?.variables.find((v) => v.name === "writes")?.value,
    ).toBe(0);
  });
});
describe("debug on real trace", () => {
  const steps = cppAdapter.execute(
    "int twice(int x){\n int y=x*2;\n return y;\n}\nint main(){\n int a=2;\n a=twice(a);\n cout<<a;\n return 0;\n}",
    "",
  ).steps;
  const index = steps.findIndex(
    (s) => s.line === 6 && s.event === "declare" && s.stack.length === 1,
  );
  it("step into, over and out honor call depth", () => {
    expect(index).toBeGreaterThan(0);
    const enter = debugTarget(steps, index, "into", []);
    expect(steps[enter].stack.length).toBe(2);
    const over = debugTarget(steps, index, "over", []);
    expect(steps[over].stack.length).toBe(1);
    expect(steps[over].line).toBe(7);
    const out = debugTarget(steps, enter, "out", []);
    expect(steps[out].stack.length).toBe(1);
  });
  it("continue stops on breakpoint and no breakpoint goes to end", () => {
    const start = steps.findIndex((s) => s.line === 6 && s.event === "declare");
    const target = debugTarget(steps, start, "continue", [8]);
    expect(steps[target].line).toBe(8);
    expect(hitsBreakpoint(steps[target - 1], steps[target], [8])).toBe(true);
    expect(debugTarget(steps, start, "continue", [])).toBe(steps.length - 1);
  });
  it("prediction is taken from a future change in the actual snapshot", () => {
    const i = steps.findIndex(
      (s) => s.event === "declare" && s.variables.some((v) => v.name === "a"),
    );
    const q = prediction(steps, i);
    expect(q?.variable.name).toBe("a");
    expect(q?.answer).toBe("4");
    expect(q!.index).toBeGreaterThan(i);
  });
});
describe("completion", () => {
  function options(source: string) {
    const state = EditorState.create({ doc: source });
    return (
      cppCompletion(new CompletionContext(state, state.doc.length, true))
        ?.options ?? []
    );
  }
  it("offers vector methods in incomplete code", () => {
    const labels = options("int main(){vector<int> values;values.").map(
      (v) => v.label,
    );
    expect(labels).toContain("push_back");
    expect(labels).not.toContain("top");
  });
  it("offers declared identifiers and snippets", () => {
    const labels = options("int main(){int total=0; tot").map((v) => v.label);
    expect(labels).toContain("total");
    expect(labels).toContain("for-index");
  });
});
describe("backup and output matching", () => {
  function storage() {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, String(v)),
      removeItem: (k: string) => data.delete(k),
    });
    return data;
  }
  it("exports and restores validated data while keeping existing code", () => {
    const data = storage();
    data.set(
      "cv-draft",
      JSON.stringify({ code: "int main(){}", input: "", example: "bubble" }),
    );
    const backup = makeBackup();
    data.set(
      "cv-draft",
      JSON.stringify({
        code: "int main(){int current=1;}",
        input: "2",
        example: "sum",
      }),
    );
    restoreBackup(backup);
    expect(JSON.parse(data.get("cv-draft")!).code).toBe("int main(){}");
    expect(
      JSON.parse(data.get("cv-saved")!).some((s: { code: string }) =>
        s.code.includes("current"),
      ),
    ).toBe(true);
  });
  it("rejects malformed and oversized content before writing", () => {
    const data = storage();
    data.set("cv-theme", '"dark"');
    expect(() =>
      restoreBackup({
        format: "CodeVision",
        version: 1,
        data: {
          "cv-draft": { code: "x".repeat(1000001), input: "", example: "x" },
        },
      }),
    ).toThrow();
    expect(data.get("cv-theme")).toBe('"dark"');
    expect(() =>
      validateBackup({ format: "Other", version: 1, data: {} }),
    ).toThrow();
  });
  it("ignores foreign storage keys", () => {
    expect(
      validateBackup({
        format: "CodeVision",
        version: 1,
        data: { "not-codevision": "secret", "cv-theme": "light" },
      }).data,
    ).toEqual({ "cv-theme": "light" });
  });
  it("rolls back all managed keys when a storage write fails", () => {
    const data = storage();
    data.set(
      "cv-draft",
      JSON.stringify({ code: "int main(){}", input: "", example: "sum" }),
    );
    data.set("cv-theme", '"dark"');
    const before = new Map(data);
    let fail = true;
    vi.spyOn(localStorage, "setItem").mockImplementation((key, value) => {
      if (key === "cv-saved" && fail) {
        fail = false;
        throw Error("quota");
      }
      data.set(key, String(value));
    });
    expect(() =>
      restoreBackup({
        format: "CodeVision",
        version: 1,
        data: { "cv-theme": "light" },
      }),
    ).toThrow("dung lượng");
    expect(data).toEqual(before);
  });
  it("whitespace mode and exact mode differ deliberately", () => {
    expect(normalizeOutput("1  2\n", true)).toBe("1 2");
    expect(normalizeOutput("1  2\n", false)).toBe("1  2\n");
    expect(outputDifference("abc\nx", "abc\ny")).toEqual({
      offset: 4,
      line: 2,
      column: 1,
    });
  });
});
