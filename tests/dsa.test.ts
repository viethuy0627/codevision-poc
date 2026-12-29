import { differentialCases } from "./dsa-fixtures";
import { expect, it, describe } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
import { examples } from "../src/examples";
const run = (body: string, input = "") =>
  cppAdapter.execute(
    `#include <bits/stdc++.h>\nusing namespace std;\nint main(){${body}return 0;}`,
    input,
  );

describe("DSA execution and static checks", () => {
  it("unknown STL method is red at the method token before execution", () => {
    const code = "int main(){vector<int> v;v.push_bak(3);return 0;}";
    const issue = analyzeSource(code).find((d) =>
      d.message.includes("push_bak"),
    );
    expect(issue?.severity).toBe("error");
    expect(code.slice(issue!.from, issue!.to)).toBe("push_bak");
  });
  for (const [name, code, input] of differentialCases)
    it(name, () => {
      const result = run(code, input);
      expect(result.error).toBeUndefined();
      expect(result.steps.length).toBeGreaterThan(2);
      expect(
        analyzeSource(
          `#include <bits/stdc++.h>\nusing namespace std;\nint main(){${code}return 0;}`,
        ).filter((d) => d.severity === "error"),
      ).toEqual([]);
    });
  it("functions by value, mutable reference and const reference", () => {
    const code =
      "#include <bits/stdc++.h>\nusing namespace std;\nvoid change(vector<int>& a){for(auto& x:a)x+=3;} int total(const vector<int>& a){return accumulate(a.begin(),a.end(),0);} void copy(vector<int> a){a[0]=99;} int main(){vector<int> a={1,2};copy(a);change(a);cout<<total(a);return 0;}";
    const r = cppAdapter.execute(code, "");
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("9");
    expect(analyzeSource(code)).toEqual([]);
  });
  it("function comparator is really executed and traced", () => {
    const r = cppAdapter.execute(
      "bool compare(int a,int b){return a>b;}int main(){vector<int> a={1,4,2};sort(a.begin(),a.end(),compare);for(int x:a)cout<<x;return 0;}",
      "",
    );
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("421");
    expect(r.steps.some((s) => s.stack.some((f) => f.name === "compare"))).toBe(
      true,
    );
  });
  it("snapshot and references do not mutate previous steps", () => {
    const r = run("vector<int> v={1};v.push_back(2);v.erase(v.begin());");
    expect(r.error).toBeUndefined();
    expect(
      r.steps.find((s) => s.event === "declare")?.variables[0].value,
    ).toEqual([1]);
    expect(
      r.steps.find((s) => s.event === "library-push_back")?.variables[0].value,
    ).toEqual([1, 2]);
    expect(
      r.steps.find((s) => s.event === "library-erase")?.variables[0].value,
    ).toEqual([2]);
  });
  it("64-bit snapshots serialize without losing digits", () => {
    const r = run("long long n=9007199254740993LL;n++;cout<<n;");
    expect(r.error).toBeUndefined();
    expect(r.steps.find((s) => s.event === "declare")?.variables[0].value).toBe(
      "9007199254740993",
    );
    expect(r.steps.at(-1)?.output).toBe("9007199254740994");
    expect(() => JSON.stringify(r)).not.toThrow();
  });
  for (const example of examples.slice(10))
    it(`lesson ${example.id}`, () => {
      const r = cppAdapter.execute(example.code, example.input);
      expect(r.error).toBeUndefined();
      expect(r.steps.at(-1)?.output).toBe(example.expected);
      expect(analyzeSource(example.code)).toEqual([]);
    });
  const errors: [string, string][] = [
    [`vector<int> v={${Array(257).fill(1).join(",")}};`, "256"],
    ["stack<int> s;s={1,2};", "rỗng"],
    ["vector<int> v;v.pop_back();", "rỗng"],
    ["stack<int> s;cout<<s.top();", "rỗng"],
    ["queue<int> q;q.pop();", "rỗng"],
    ["priority_queue<int> q;cout<<q.top();", "rỗng"],
    ["vector<int> v(257);", "256"],
    ["vector<int> v={1};cout<<v.at(1);", "ngoài"],
    ["const vector<int> v={1};v.push_back(2);", "const"],
    ["const int n=3;n++;", "const"],
    [
      "vector<int> v={1};auto it=v.begin();v.reserve(20);cout<<*it;",
      "mất hiệu lực",
    ],
    [
      "vector<int> v={1,2};auto it=v.begin()+1;v.erase(v.begin());cout<<*it;",
      "mất hiệu lực",
    ],
    ["vector<int> a={1},b={2};sort(a.begin(),b.end());", "cùng container"],
    ["long long n=9223372036854775807LL;n++;", "Tràn số"],
    ["vector<bool> v={true};bool& x=v[0];", "proxy"],
    ["vector<int> v={1};for(int x:v)v.push_back(x);", "mất hiệu lực"],
    ["int x;int& y=3;", "Vế trái"],
    ["stack<int> s={1,2};", "rỗng"],
    ["const int n;", "khởi tạo"],
  ];
  for (const [code, message] of errors)
    it(`guard ${code}`, () =>
      expect(run(code).error?.message).toContain(message));
});
