import { modelConfig } from "./model";
const allowed = [true, false].flatMap((fp16) => {
  const record = modelConfig(fp16);
  return [record.model, record.model_lib];
});
export function allowedModelRequest(url: string, method = "GET") {
  if (method.toUpperCase() !== "GET" && method.toUpperCase() !== "HEAD")
    return false;
  try {
    const normalized = new URL(url).href;
    return allowed.some((base) =>
      base.endsWith("/") ? normalized.startsWith(base) : normalized === base,
    );
  } catch {
    return false;
  }
}
