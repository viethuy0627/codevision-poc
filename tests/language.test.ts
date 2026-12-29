import { it, expect } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
import { languageCases } from "./language-fixtures";
for (const [name, body, input] of languageCases)
  it(name, () => {
    const code =
      "#include <bits/stdc++.h>\nusing namespace std;int main(){" +
      body +
      "return 0;}";
    expect(analyzeSource(code)).toEqual([]);
    expect(cppAdapter.execute(code, input ?? "").error).toBeUndefined();
  });
for (const body of [
  "int x=1<<32;",
  "int x=1<<-1;",
  "long long x=-1LL<<2;",
  "double x=2.0&1;",
  "int x=1;getline(cin,x);",
  "int x=true?1:string(2,'a');",
  "using X=int;using X=double;",
  "typedef auto X;",
])
  it("reject " + body, () => {
    expect(
      cppAdapter.execute("int main(){" + body + "return 0;}", "").error,
    ).toBeDefined();
  });
it("never executes the unused conditional branch", () => {
  const r = cppAdapter.execute(
    "int main(){int x=0;cout<<(true?1.0:1/0)<<' '<<(false?++x:7)<<' '<<x;return 0;}",
    "",
  );
  expect(r.error).toBeUndefined();
  expect(r.steps.at(-1)?.output).toBe("1 7 0");
});
it("qualified builtin keeps its own return type inside conditional", () => {
  const code =
    "double abs(int x){return 5.5;}int main(){int x=1;cout<<(true?std::abs(x):0)/2;return 0;}";
  expect(analyzeSource(code)).toEqual([]);
  const result = cppAdapter.execute(code, "");
  expect(result.error).toBeUndefined();
  expect(result.steps.at(-1)?.output).toBe("0");
});
