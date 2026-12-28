import fs from "node:fs";
import path from "node:path";
const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
const report = [
  "# Third-party licenses",
  "",
  "Generated from installed lockfile packages. Direct runtime packages and development dependencies are listed below. Full available license notices are distributed in public/licenses.txt.",
  "",
  "| Package | Version | License |",
  "|---|---|---|",
];
let notices = "CodeVision third-party notices\n\n";
for (const [location, pkg] of Object.entries(lock.packages)) {
  if (!location || !fs.existsSync(location)) continue;
  const manifest = path.join(location, "package.json");
  if (!fs.existsSync(manifest)) continue;
  const info = JSON.parse(fs.readFileSync(manifest, "utf8"));
  report.push(
    `| ${info.name} | ${info.version} | ${pkg.license ?? info.license ?? "See notice"} |`,
  );
  notices += `\n${"=".repeat(70)}\n${info.name}@${info.version} (${pkg.license ?? info.license ?? "See notice"})\n`;
  for (const file of fs
    .readdirSync(location)
    .filter((n) => /^(license|licence|copying|notice)(\.|$)/i.test(n))) {
    const p = path.join(location, file);
    if (fs.statSync(p).isFile())
      notices += `\n${file}\n${fs
        .readFileSync(p, "utf8")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+$/gm, "")
        .trimEnd()}\n`;
  }
}
fs.mkdirSync("public", { recursive: true });
if (fs.existsSync("public/ai-model-LICENSE.txt")) {
  const modelLicense =
    fs
      .readFileSync("public/ai-model-LICENSE.txt", "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+$/gm, "")
      .trim() + "\n";
  fs.writeFileSync("public/ai-model-LICENSE.txt", modelLicense);
  notices +=
    "\nQwen2.5-Coder-1.5B-Instruct — Qwen / Alibaba Cloud; MLC quantization by mlc-ai. Apache-2.0. Weights are downloaded directly by the browser, not bundled in this repository.\n" +
    modelLicense;
  report.push(
    "\n## Optional local AI model\n",
    "Qwen2.5-Coder 1.5B Instruct and MLC quantized weights: Apache-2.0. Runtime WebLLM and prebuilt MLC model libraries: Apache-2.0. Exact model/library revisions are pinned in src/ai/model.ts. Model license is distributed in public/ai-model-LICENSE.txt and public/licenses.txt.",
    "",
    "- Original model: https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct",
    "- Quantized weights: https://huggingface.co/mlc-ai/Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC",
    "- Runtime: https://github.com/mlc-ai/web-llm",
    "- Libraries: https://github.com/mlc-ai/binary-mlc-llm-libs",
  );
}
fs.writeFileSync("public/licenses.txt", notices.trimEnd() + "\n");
fs.writeFileSync(
  "THIRD_PARTY_LICENSES.md",
  report.join("\n") +
    "\n\nReviewed 2026-12-28. React, Vite and CodeMirror use MIT; Lucide uses ISC. No paid service SDK is included. GitHub Pages/Actions are services subject to GitHub terms; see DEPLOYMENT.md.\n",
);
