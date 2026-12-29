import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { lessons } from "../src/learning";
import { cppAdapter } from "../src/engine/runtime";
import { normalizeOutput } from "../src/workspace";
const available =
  spawnSync("g++", ["--version"], { timeout: 5000 }).status === 0;
it.skipIf(!available)(
  "đối chiếu 25 lời giải và 200 ca chuẩn với C++17",
  () => {
    const dir = mkdtempSync(path.join(tmpdir(), "codevision-lessons-"));
    try {
      const source = path.join(dir, "lessons.cpp"),
        binary = path.join(
          dir,
          process.platform === "win32" ? "lessons.exe" : "lessons",
        );
      writeFileSync(
        source,
        "#include <bits/stdc++.h>\nusing namespace std;\n" +
          lessons
            .map(
              (l, i) =>
                `namespace lesson${i}{${l.solution.replace(/^#include.*$/gm, "").replace("int main()", "int solve()")}}`,
            )
            .join("\n") +
          `\nint main(){int id;cin>>id;cin.ignore();switch(id){${lessons.map((_, i) => `case ${i}:return lesson${i}::solve();`).join("")}}}`,
      );
      execFileSync(
        "g++",
        ["-std=c++17", "-Wall", "-Wextra", source, "-o", binary],
        { timeout: 30000 },
      );
      expect(lessons).toHaveLength(25);
      for (const [i, l] of lessons.entries())
        for (const test of l.tests) {
          const native = execFileSync(binary, [], {
            input: `${i}\n${test.input}`,
            timeout: 2000,
            encoding: "utf8",
          });
          const result = cppAdapter.execute(l.solution, test.input);
          expect(result.error, `${l.id}/${test.name}`).toBeUndefined();
          expect(normalizeOutput(native, true), `${l.id}/${test.name}`).toBe(
            normalizeOutput(test.expected, true),
          );
          expect(
            normalizeOutput(result.steps.at(-1)?.output ?? "", true),
            `${l.id}/${test.name}`,
          ).toBe(normalizeOutput(native, true));
        }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  45000,
);
