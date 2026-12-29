import type { TraceStep } from "./engine/types";
export type DebugMode = "into" | "over" | "out" | "continue";
export function hitsBreakpoint(
  before: TraceStep,
  next: TraceStep,
  lines: number[],
) {
  return (
    lines.includes(next.line) &&
    (before.line !== next.line ||
      before.stack.at(-1)?.id !== next.stack.at(-1)?.id)
  );
}
export function debugTarget(
  steps: TraceStep[],
  index: number,
  mode: DebugMode,
  breakpoints: number[],
) {
  const current = steps[index];
  if (!current) return 0;
  const depth = current.stack.length,
    frame = current.stack.at(-1)?.id;
  for (let i = index + 1; i < steps.length; i++) {
    const s = steps[i];
    if (mode === "continue") {
      if (hitsBreakpoint(steps[i - 1], s, breakpoints)) return i;
      continue;
    }
    if (mode === "out") {
      if (s.stack.length < depth) return i;
      continue;
    }
    if (mode === "over" && s.stack.length > depth) continue;
    if (s.line !== current.line || s.stack.at(-1)?.id !== frame) return i;
  }
  return Math.max(0, steps.length - 1);
}
export function prediction(steps: TraceStep[], index: number) {
  const current = steps[index];
  if (!current) return;
  for (let i = index + 1; i < steps.length; i++) {
    const step = steps[i];
    const variable = step.variables.find(
      (v) =>
        current.variables.some((c) => c.id === v.id) &&
        JSON.stringify(current.variables.find((c) => c.id === v.id)?.value) !==
          JSON.stringify(v.value),
    );
    if (variable)
      return {
        index: i,
        step,
        variable,
        answer:
          typeof variable.value === "string"
            ? variable.value
            : JSON.stringify(variable.value),
      };
  }
}
