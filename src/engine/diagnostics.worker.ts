import { analyzeSource } from "./diagnostics";
self.onmessage = (event: MessageEvent<{ id: number; code: string }>) => {
  self.postMessage({
    id: event.data.id,
    diagnostics: analyzeSource(event.data.code),
  });
};
