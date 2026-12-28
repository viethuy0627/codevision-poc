export const MODEL_NAME = "Qwen2.5-Coder 1.5B";
export const MODEL_DOWNLOAD_MB = 869;
export function modelConfig(fp16: boolean) {
  const variant = fp16 ? "q4f16_1" : "q4f32_1";
  const revision = fp16
    ? "30184a4f713a9aaf6c548ace1290615d0ea041ff"
    : "0d603ead13079d75115c46fc5429401fd5166509";
  return {
    model_id: `Qwen2.5-Coder-1.5B-Instruct-${variant}-MLC`,
    model: `https://huggingface.co/mlc-ai/Qwen2.5-Coder-1.5B-Instruct-${variant}-MLC/resolve/${revision}/`,
    model_lib: `https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/146ed9cd4b4062e967b017fd2291f7106b50599f/web-llm-models/v0_2_87/base/Qwen2-1.5B-Instruct-${variant}_cs1k-webgpu.wasm`,
    overrides: { context_window_size: 4096 },
  };
}
export type AIRequest =
  | { type: "load"; fp16: boolean }
  | { type: "ask"; id: number; messages: import("./context").ChatTurn[] }
  | { type: "interrupt" }
  | { type: "delete-cache"; fp16: boolean };
export type AIResponse =
  | { type: "progress"; progress: number; text: string }
  | { type: "ready" }
  | { type: "delta"; id: number; text: string }
  | { type: "done"; id: number }
  | { type: "error"; message: string; id?: number }
  | { type: "cache-deleted" };
