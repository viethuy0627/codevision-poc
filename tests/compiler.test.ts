import { languageCases } from "./language-fixtures";
import { invalidPrograms } from "./preflight-fixtures";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { examples } from "../src/examples";
import { cppAdapter } from "../src/engine/runtime";
import { differentialCases as originalCases } from "./dsa-fixtures";
import { collectionCases } from "./collections-fixtures";
const differentialCases: [string, string, string?][] = [
  ...originalCases,
  ...languageCases,
  ...collectionCases.map(([name, body]) => [name, body] as [string, string]),
];
const available =
  spawnSync("g++", ["--version"], { timeout: 5000 }).status === 0;
it.skipIf(!available)(
  "g++ rejects the same preflight errors before executing anything",
  () => {
    const dir = mkdtempSync(path.join(tmpdir(), "codevision-invalid-"));
    try {
      for (const code of invalidPrograms) {
        const source = path.join(dir, "main.cpp");
        writeFileSync(
          source,
          "#include <bits/stdc++.h>\nusing namespace std;\n" + code,
        );
        const native = spawnSync(
          "g++",
          ["-std=c++17", "-fsyntax-only", source],
          { timeout: 15000, encoding: "utf8" },
        );
        expect(native.error).toBeUndefined();
        expect(native.status).not.toBe(0);
        const r = cppAdapter.execute(code, "");
        expect(r.error).toBeDefined();
        expect(r.steps).toEqual([]);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  45000,
);
it.skipIf(!available)(
  "đối chiếu tất cả bài mẫu với g++ C++17",
  () => {
    const dir = mkdtempSync(path.join(tmpdir(), "codevision-"));
    try {
      for (const example of examples) {
        const source = path.join(dir, "main.cpp"),
          binary = path.join(
            dir,
            process.platform === "win32" ? "main.exe" : "main",
          );
        writeFileSync(source, example.code);
        execFileSync(
          "g++",
          ["-std=c++17", "-Wall", "-Wextra", source, "-o", binary],
          { timeout: 30000 },
        );
        const native = execFileSync(binary, [], {
          input: example.input,
          timeout: 2000,
          encoding: "utf8",
        }).replace(/\r\n/g, "\n");
        const r = cppAdapter.execute(example.code, example.input);
        expect(r.error).toBeUndefined();
        expect(r.steps.at(-1)?.output, example.name).toBe(native);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  120000,
);
it.skipIf(!available)(
  "đối chiếu STL, iterator và số nguyên 64 bit với g++ C++17",
  () => {
    const dir = mkdtempSync(path.join(tmpdir(), "codevision-stl-"));
    try {
      const source = path.join(dir, "fixtures.cpp");
      const binary = path.join(
        dir,
        process.platform === "win32" ? "fixtures.exe" : "fixtures",
      );
      writeFileSync(
        source,
        "#include <bits/stdc++.h>\nusing namespace std;\n" +
          differentialCases
            .map(([, body], i) => `void fixture${i}(){${body}}`)
            .join("\n") +
          `\nint main(){int choice;cin>>choice;cin.ignore();switch(choice){${differentialCases.map((_, i) => `case ${i}:fixture${i}();break;`).join("")}}}`,
      );
      execFileSync(
        "g++",
        ["-std=c++17", "-Wall", "-Wextra", source, "-o", binary],
        { timeout: 30000 },
      );
      for (const [i, [name, body, input]] of differentialCases.entries()) {
        const native = execFileSync(binary, [], {
          input: `${i}\n${input ?? ""}`,
          timeout: 2000,
          encoding: "utf8",
        }).replace(/\r\n/g, "\n");
        const r = cppAdapter.execute(
          `#include <bits/stdc++.h>\nusing namespace std;int main(){${body}return 0;}`,
          input ?? "",
        );
        expect(r.error, name).toBeUndefined();
        expect(r.steps.at(-1)?.output, name).toBe(native);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  45000,
);
