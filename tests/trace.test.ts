import { expect, it } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import {
  compactResult,
  expandResult,
  TraceRecorder,
} from "../src/engine/trace";
import { examples } from "../src/examples";
import { comparisonCode, type Sorting } from "../src/learning";
for (const example of examples)
  it(`trace roundtrip ${example.id}`, () => {
    const result = cppAdapter.execute(example.code, example.input),
      packed = compactResult(result);
    expect(expandResult(JSON.parse(JSON.stringify(packed)))).toEqual(result);
  });
it("shares unchanged snapshots without changing earlier values", () => {
  const r = cppAdapter.execute(
    "int main(){vector<int> a={1,2};int x=0;x++;a[0]=9;return 0;}",
    "",
  );
  const snapshots = r.steps
    .map((s) => s.variables.find((v) => v.name === "a"))
    .filter((v) => !!v);
  const first = snapshots[0]!;
  expect(first.value).toEqual([1, 2]);
  expect(snapshots.some((v) => v === first)).toBe(true);
  expect(snapshots.at(-1)?.value).toEqual([9, 2]);
  expect(first.value).toEqual([1, 2]);
});
it("preserves recursion, references, error and output and creates checkpoints", () => {
  const result = cppAdapter.execute(
    "int f(int n){if(n==0)return 1;int answer=n*f(n-1);return answer;}int main(){vector<int> a(8,0);for(int i=0;i<8;i++){a[i]=f(3);cout<<a[i]<<' ';}int bad=1/0;return 0;}",
    "",
  );
  const packed = compactResult(result);
  expect(packed.trace.checkpoints.length).toBeGreaterThan(1);
  expect(expandResult(structuredClone(packed))).toEqual(result);
  expect(result.error).toBeDefined();
  expect(JSON.stringify(packed).length).toBeLessThan(
    JSON.stringify(result).length * 0.55,
  );
});
it("enforces the encoded trace budget", () => {
  const step = cppAdapter.execute("int main(){return 0;}", "").steps[0];
  expect(() => new TraceRecorder(10).push(step)).toThrow(/12 MB/);
});
it("rejects incompatible or dangling trace references", () => {
  const packed = compactResult(
    cppAdapter.execute("int main(){int a=1;return 0;}", ""),
  );
  const copy = structuredClone(packed);
  copy.trace.version = 2 as 1;
  expect(() => expandResult(copy)).toThrow(/Phiên bản/);
  const event = packed.trace.events.find((e) => e.set.length)!;
  event.set[0][1] = 999999;
  expect(() => expandResult(packed)).toThrow(/tham chiếu/);
});
for (const kind of ["bubble", "insertion", "selection", "merge"] as Sorting[])
  it(`16-element comparison ${kind}`, () => {
    for (const values of [
      Array.from({ length: 16 }, (_, i) => 16 - i),
      Array.from({ length: 16 }, (_, i) => i % 3),
    ]) {
      const result = cppAdapter.execute(comparisonCode(kind, values), "");
      expect(result.error).toBeUndefined();
      expect(result.steps.at(-1)?.output.trim()).toBe(
        [...values].sort((a, b) => a - b).join(" "),
      );
      expect(expandResult(compactResult(result))).toEqual(result);
    }
  });
