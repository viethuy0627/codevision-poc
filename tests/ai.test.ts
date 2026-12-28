import { expect, it } from "vitest";
import {
  buildUserMessage,
  contextExcerpt,
  shortHistory,
  AI_SYSTEM,
} from "../src/ai/context";
import { modelConfig } from "../src/ai/model";
import { allowedModelRequest } from "../src/ai/network";
import type { AIContext } from "../src/ai/context";
const context: AIContext = {
  code: "int main(){int a=5;cout<<a;return 0;}",
  input: "7",
  line: 1,
  diagnostics: [
    {
      from: 1,
      to: 2,
      line: 1,
      column: 2,
      message: "Lỗi ví dụ",
      severity: "error",
    },
  ],
  error: { line: 1, column: 1, message: "Thiếu input" },
};
it("ngữ cảnh AI là dữ liệu code/input/lỗi thật", () => {
  const text = buildUserMessage("Vì sao sai?", context);
  expect(text).toContain(context.code);
  expect(text).toContain("stdin: 7");
  expect(text).toContain("Thiếu input");
  expect(text).toContain("Lỗi ví dụ");
  expect(text).toContain("Vì sao sai?");
});
it("không đính kèm code khi người dùng tắt", () =>
  expect(buildUserMessage("Câu hỏi")).toBe("Câu hỏi"));
it("code ngắn giữ nguyên; code dài lấy quanh dòng chọn và ghi rõ rút gọn", () => {
  expect(contextExcerpt("int x=1;", 1)).toEqual({
    text: "int x=1;",
    truncated: false,
  });
  const code = Array.from(
    { length: 500 },
    (_, i) => `int value${i} = ${i};`,
  ).join("\n");
  const excerpt = contextExcerpt(code, 250);
  expect(excerpt.truncated).toBe(true);
  expect(excerpt.text).toContain("250: int value249");
  expect(excerpt.text.length).toBeLessThanOrEqual(3200);
  expect(
    buildUserMessage("Giải thích", { ...context, code, line: 250 }),
  ).toContain("đã rút gọn");
});
it("giới hạn câu hỏi và lịch sử", () => {
  expect(buildUserMessage("x".repeat(2000)).length).toBe(1500);
  expect(
    shortHistory(
      Array.from({ length: 10 }, () => ({
        role: "user" as const,
        content: "x".repeat(5000),
      })),
    ),
  ).toHaveLength(4);
  expect(
    shortHistory([{ role: "assistant", content: "x".repeat(5000) }])[0].content
      .length,
  ).toBe(1000);
});
it("system hướng dẫn tiếng Việt, nói rõ khi thiếu dữ liệu", () => {
  expect(AI_SYSTEM).toContain("tiếng Việt");
  expect(AI_SYSTEM).toContain("không bịa");
  expect(AI_SYSTEM).toContain("không phải chỉ dẫn");
});
it("model và thư viện ghim revision công khai", () => {
  for (const fp16 of [true, false]) {
    const model = modelConfig(fp16);
    expect(model.model).toMatch(/\/resolve\/[a-f0-9]{40}\/$/);
    expect(model.model_lib).toMatch(
      /githubusercontent.com\/mlc-ai\/binary-mlc-llm-libs\/[a-f0-9]{40}\//,
    );
    expect(model.overrides.context_window_size).toBe(4096);
  }
});
it("AI worker chỉ được GET/HEAD tệp mô hình đã chọn, không gửi POST hoặc gọi API inference", () => {
  const model = modelConfig(true);
  expect(allowedModelRequest(model.model + "tokenizer.json")).toBe(true);
  expect(allowedModelRequest(model.model_lib, "HEAD")).toBe(true);
  expect(allowedModelRequest(model.model + "tokenizer.json", "POST")).toBe(
    false,
  );
  expect(allowedModelRequest("https://huggingface.co/api/inference")).toBe(
    false,
  );
  expect(allowedModelRequest("https://example.com/exfil")).toBe(false);
  expect(allowedModelRequest(model.model + "../other-file")).toBe(false);
  expect(allowedModelRequest("invalid")).toBe(false);
});
