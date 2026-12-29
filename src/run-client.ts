import type { RunResult } from "./engine/types";
export function runCode(
  code: string,
  input: string,
  signal?: AbortSignal,
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Đã dừng."));
      return;
    }
    const worker = new Worker(new URL("./engine/worker.ts", import.meta.url), {
      type: "module",
    });
    const cleanup = () => {
      worker.terminate();
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      reject(new Error("Đã dừng."));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Đã dừng Worker sau 6 giây."));
    }, 6000);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = (e: MessageEvent<RunResult>) => {
      cleanup();
      resolve(e.data);
    };
    worker.onerror = () => {
      cleanup();
      reject(new Error("Không thể chạy Worker. Hãy tải lại trang."));
    };
    worker.postMessage({ code, input });
  });
}
