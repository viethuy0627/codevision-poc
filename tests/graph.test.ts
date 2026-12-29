import { expect, it } from "vitest";
import { readGraph, parentPath } from "../src/graph-model";
import { graphInput, dijkstraCode } from "../src/graph-lab";
import { cppAdapter } from "../src/engine/runtime";
import { analyzeSource } from "../src/engine/diagnostics";
it("reads weighted adjacency without confusing weights with vertex ids", () => {
  expect(
    readGraph(
      [
        [
          [1, 9],
          [0, 0],
        ],
        [],
      ],
      true,
    ),
  ).toEqual({
    edges: [
      { from: 0, to: 1, weight: 9 },
      { from: 0, to: 0, weight: 0 },
    ],
    warning: "",
  });
  expect(
    readGraph(
      [
        [
          [7, 2],
          [1, "bad"],
        ],
        [],
      ],
      true,
    ).warning,
  ).toContain("phạm vi");
});
it("follows only real parent states and detects incomplete/cyclic paths", () => {
  expect(parentPath([-1, 2, 0, 1], 0, 3, 4).nodes).toEqual([0, 2, 1, 3]);
  expect(parentPath([-1, -1], 0, 1, 2).nodes).toEqual([]);
  expect(parentPath([-1, 2, 1], 0, 2, 3).message).toContain("chu trình");
  expect(parentPath([-1], 0, 0, 1).nodes).toEqual([0]);
  expect(parentPath(undefined, 0, 0, 1).nodes).toEqual([]);
});
for (const args of [
  [0, 0, 0, ""],
  [9, 0, 1, ""],
  [2, 0, 2, ""],
  [2, 0, 1, "0 1 -1"],
  [2, 0, 1, "0 2 1"],
  [2, 0, 1, "0 1 1001"],
  [2, 0, 1, "0 1 2 3"],
] as [number, number, number, string][])
  it(`rejects graph ${args}`, () =>
    expect(() => graphInput(...args)).toThrow());
for (const [name, n, s, t, edges, expected] of [
  ["improving path", 4, 0, 3, "0 1 8\n0 2 2\n2 1 1\n1 3 4", "7\n0 2 1 3 "],
  ["unreachable", 3, 0, 2, "0 1 0", "UNREACHABLE"],
  ["single vertex", 1, 0, 0, "", "0\n0 "],
  ["other source", 3, 2, 0, "2 1 2\n1 0 4", "6\n2 1 0 "],
  ["zero cycle", 3, 0, 2, "0 1 0\n1 0 0\n1 2 3", "3\n0 1 2 "],
] as [string, number, number, number, string, string][])
  it(`Dijkstra ${name}`, () => {
    expect(analyzeSource(dijkstraCode)).toEqual([]);
    const r = cppAdapter.execute(dijkstraCode, graphInput(n, s, t, edges));
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe(expected);
  });
