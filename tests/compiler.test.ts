import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { examples } from "../src/examples";
import { cppAdapter } from "../src/engine/runtime";
const available =
  spawnSync("g++", ["--version"], { timeout: 5000 }).status === 0;
it.skipIf(!available)(
  "đối chiếu tất cả 10 bài mẫu với g++ C++17",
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
