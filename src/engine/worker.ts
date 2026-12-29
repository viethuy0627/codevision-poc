import { cppAdapter } from "./runtime";
import { compactResult } from "./trace";
self.onmessage = (event: MessageEvent<{ code: string; input: string }>) => {
  self.postMessage(
    compactResult(cppAdapter.execute(event.data.code, event.data.input)),
  );
};
