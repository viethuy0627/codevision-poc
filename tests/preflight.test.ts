import { expect, it } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
import { invalidPrograms } from "./preflight-fixtures";
for (const code of invalidPrograms)
  it(`reject before execution ${code}`, () => {
    const errors = analyzeSource(code).filter((d) => d.severity === "error");
    expect(errors.length).toBeGreaterThan(0);
    const r = cppAdapter.execute(code, "");
    expect(r.steps).toEqual([]);
    expect(r.error).toMatchObject({
      line: errors[0].line,
      column: errors[0].column,
      message: errors[0].message,
    });
  });
it("valid unused branch remains unevaluated", () => {
  const code =
    "int main(){int a[]={1};if(false)cout<<a[8];cout<<(false?1/0:7);return 0;}";
  const r = cppAdapter.execute(code, "");
  expect(r.error).toBeUndefined();
  expect(r.steps.at(-1)?.output).toBe("7");
});
