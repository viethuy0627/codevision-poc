import { describe, it, expect } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
import { collectionCases } from "./collections-fixtures";
describe("nested C++ and ordered collections", () => {
  it("cin uses the mapped/second component type", () => {
    const r = cppAdapter.execute(
      "int main(){pair<int,string> p;map<int,string> m;cin>>p.second>>m[1];cout<<p.second<<m[1];return 0;}",
      "cat dog",
    );
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("catdog");
  });
  for (const [name, body, expected] of collectionCases)
    it(name, () => {
      const source = `#include <bits/stdc++.h>\nusing namespace std;int main(){${body}return 0;}`;
      const r = cppAdapter.execute(source, "");
      expect(r.error).toBeUndefined();
      expect(r.steps.at(-1)?.output).toBe(expected);
      expect(analyzeSource(source)).toEqual([]);
      expect(() => JSON.stringify(r)).not.toThrow();
    });
  for (const [body, message] of [
    ["map<int,int> m={{1,2}};pair<int,int>& p=*m.begin();", "khóa const"],
    ["map<int,int> m={{1,2}};auto p=*m.begin();p.first=3;", "const"],
    ["map<int,int> m={{1,2}};for(auto p:m)p.first=3;", "const"],
    [
      "vector<vector<int>> a={{1}};int& x=a[0].front();a.reserve(8);cout<<x;",
      "mất hiệu lực",
    ],
    [
      "vector<vector<int>> a={{1}};auto it=begin(a[0]);a.reserve(8);cout<<*it;",
      "mất hiệu lực",
    ],
    ["map<int,int> m={{1,2}};sort(m.begin(),m.end());", "map/set"],
    ["const map<int,int> m={{1,2}};cout<<m[1];", "const"],
    ["map<int,int> m={{1,2}};for(auto& p:m)p.first=8;", "const"],
    ["set<int> s={1};auto it=s.begin();*it=3;", "const"],
    ["map<int,int> m;cout<<m.at(3);", "khóa"],
    [
      "vector<vector<int>> a={{1}};auto& row=a[0];a.reserve(8);cout<<row[0];",
      "mất hiệu lực",
    ],
    ["vector<vector<int>> a(40,vector<int>(100));", "2.000"],
  ])
    it(`guard ${body}`, () =>
      expect(
        cppAdapter.execute(`int main(){${body}return 0;}`, "").error?.message,
      ).toContain(message));
});
