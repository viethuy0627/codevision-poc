import {
  CreateMLCEngine,
  deleteModelAllInfoInCache,
  type MLCEngine,
  type ChatCompletionMessageParam,
} from "@mlc-ai/web-llm";
import { modelConfig, type AIRequest, type AIResponse } from "./model";
import { AI_SYSTEM } from "./context";
import { allowedModelRequest } from "./network";
const modelFetch = self.fetch.bind(self);
self.fetch = (resource, init) => {
  const url = resource instanceof Request ? resource.url : String(resource),
    method =
      init?.method ?? (resource instanceof Request ? resource.method : "GET");
  if (!allowedModelRequest(url, method))
    return Promise.reject(
      new Error(
        "AI chỉ được tải tệp mô hình đã cấu hình bằng GET/HEAD; không gửi câu hỏi hoặc code ra mạng.",
      ),
    );
  return modelFetch(resource, init);
};
let engine: MLCEngine | undefined,
  busy = false,
  interrupted = false;
const send = (event: AIResponse) => self.postMessage(event);
self.onmessage = async (event: MessageEvent<AIRequest>) => {
  const request = event.data;
  if (request.type === "interrupt") {
    interrupted = true;
    await engine?.interruptGenerate();
    return;
  }
  if (busy) {
    send({ type: "error", message: "AI đang xử lý. Hãy đợi hoặc nhấn Dừng." });
    return;
  }
  busy = true;
  try {
    if (request.type === "load") {
      const record = modelConfig(request.fp16);
      engine = await CreateMLCEngine(record.model_id, {
        appConfig: { model_list: [record], cacheBackend: "cache" },
        logLevel: "ERROR",
        initProgressCallback: (p) =>
          send({ type: "progress", progress: p.progress, text: p.text }),
      });
      send({ type: "ready" });
    } else if (request.type === "delete-cache") {
      await engine?.unload();
      engine = undefined;
      for (const fp16 of [true, false]) {
        const record = modelConfig(fp16);
        await deleteModelAllInfoInCache(record.model_id, {
          model_list: [record],
          cacheBackend: "cache",
        });
      }
      send({ type: "cache-deleted" });
    } else {
      interrupted = false;
      if (!engine) throw new Error("Hãy tải AI trước khi đặt câu hỏi.");
      const input = request.messages.slice(-5).map((m) => ({ ...m }));
      // Count real tokenizer tokens; keep space for chat formatting and the answer.
      const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: AI_SYSTEM },
        ...input,
      ];
      const count = async () => {
        let n = 0;
        for (const m of messages)
          n += (await engine!.tokenize(String(m.content ?? ""))).length + 20;
        return n;
      };
      while (messages.length > 2 && (await count()) > 2850)
        messages.splice(1, 1);
      if ((await count()) > 2850)
        throw new Error(
          "Ngữ cảnh quá dài cho AI trên máy. Tắt đính kèm code, hỏi một đoạn ngắn hơn hoặc đưa con trỏ gần đoạn cần giải thích.",
        );
      const stream = await engine.chat.completions.create({
        messages,
        stream: true,
        max_tokens: 640,
        temperature: 0.2,
      });
      let output = false;
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta.content;
        if (text) {
          output = true;
          send({ type: "delta", id: request.id, text });
        }
      }
      if (!output && !interrupted)
        throw new Error(
          "AI chưa tạo được câu trả lời. Hãy rút ngắn câu hỏi rồi thử lại.",
        );
      send({ type: "done", id: request.id });
    }
  } catch (error) {
    send({
      type: "error",
      id: request.type === "ask" ? request.id : undefined,
      message:
        error instanceof Error
          ? error.message
          : "AI không thể xử lý yêu cầu. Hãy thử lại.",
    });
  } finally {
    busy = false;
  }
};
