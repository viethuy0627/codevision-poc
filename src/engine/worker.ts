import { cppAdapter } from "./runtime";
self.onmessage = (event: MessageEvent<{ code: string; input: string }>) => {
  self.postMessage(cppAdapter.execute(event.data.code, event.data.input));
};
