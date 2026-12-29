import {
  CodeError,
  type TraceStep,
  type Variable,
  type RunResult,
} from "./types";
type Meta = Omit<TraceStep, "variables" | "before" | "stack" | "output">;
interface Delta extends Meta {
  set: [string, number][];
  remove: string[];
  order?: string[];
  stack: { id: number; name: string; line: number; variables: string[] }[];
  append: string;
}
interface Checkpoint {
  at: number;
  refs: number[];
  output: string;
}
export interface CompactTrace {
  version: 1;
  pool: Variable[];
  events: Delta[];
  checkpoints: Checkpoint[];
}
export interface PackedResult {
  kind: "compact-v1";
  trace: CompactTrace;
  duration: number;
  error?: RunResult["error"];
}
export type WorkerResult = RunResult | PackedResult;
export class TraceRecorder {
  readonly data: CompactTrace = {
    version: 1,
    pool: [],
    events: [],
    checkpoints: [],
  };
  bytes = 0;
  private poolByValue = new Map<string, number>();
  private refs = new Map<string, number>();
  private order: string[] = [];
  private output = "";
  private previous: Variable[] = [];
  constructor(private limit = 12_000_000) {}
  push(step: TraceStep): TraceStep {
    const next = new Map<string, number>(),
      set: [string, number][] = [],
      remove = [...this.refs.keys()].filter(
        (id) => !step.variables.some((v) => v.id === id),
      );
    for (const v of step.variables) {
      const json = JSON.stringify(v);
      let ref = this.poolByValue.get(json);
      if (ref === undefined) {
        ref = this.data.pool.length;
        this.data.pool.push(v);
        this.poolByValue.set(json, ref);
        this.bytes += json.length * 2;
      }
      next.set(v.id, ref);
      if (this.refs.get(v.id) !== ref) set.push([v.id, ref]);
    }
    const order = step.variables.map((v) => v.id),
      variables = order.map((id) => this.data.pool[next.get(id)!]);
    const {
      before: _before,
      variables: _variables,
      stack,
      output,
      ...meta
    } = step;
    const event: Delta = {
      ...meta,
      set,
      remove,
      order: order.join(",") === this.order.join(",") ? undefined : order,
      stack: stack.map((f) => ({
        ...f,
        variables: f.variables.map((v) => v.id),
      })),
      append: output.slice(this.output.length),
    };
    if (!output.startsWith(this.output))
      throw new CodeError(
        "Lịch sử output không liên tục.",
        step.line,
        step.column,
      );
    this.bytes += JSON.stringify(event).length * 2;
    if (this.data.events.length % 64 === 0) {
      const checkpoint = {
        at: this.data.events.length,
        refs: order.map((id) => next.get(id)!),
        output,
      };
      this.data.checkpoints.push(checkpoint);
      this.bytes += JSON.stringify(checkpoint).length * 2;
    }
    if (this.bytes > this.limit)
      throw new CodeError(
        "Lịch sử dạng gọn vượt giới hạn 12 MB. Hãy dùng dữ liệu nhỏ hơn.",
        step.line,
        step.column,
      );
    this.data.events.push(event);
    this.refs = next;
    this.order = order;
    this.output = output;
    const normalized: TraceStep = {
      ...step,
      before: this.previous,
      variables,
      stack: stack.map((f) => ({
        ...f,
        variables: f.variables.map((v) => this.data.pool[next.get(v.id)!]),
      })),
    };
    this.previous = variables;
    return normalized;
  }
}
export function compactResult(result: RunResult): PackedResult {
  const recorder = new TraceRecorder();
  for (const step of result.steps) recorder.push(step);
  return {
    kind: "compact-v1",
    trace: recorder.data,
    duration: result.duration,
    error: result.error,
  };
}
export function expandResult(result: WorkerResult): RunResult {
  if (!("kind" in result)) return result;
  const trace = result.trace;
  if (trace.version !== 1 || trace.events.length > 2500)
    throw Error("Phiên bản lịch sử không phù hợp.");
  const state = new Map<string, Variable>();
  let order: string[] = [],
    output = "",
    previous: Variable[] = [];
  const steps = trace.events.map((event) => {
    for (const id of event.remove) state.delete(id);
    for (const [id, ref] of event.set) {
      if (
        !Number.isInteger(ref) ||
        !trace.pool[ref] ||
        trace.pool[ref].id !== id
      )
        throw Error("Lịch sử chứa tham chiếu không hợp lệ.");
      state.set(id, trace.pool[ref]);
    }
    if (event.order) order = event.order;
    output += event.append;
    const variable = (id: string) => {
      const value = state.get(id);
      if (!value) throw Error("Lịch sử thiếu biến.");
      return value;
    };
    const variables = order.map(variable);
    const {
      set: _set,
      remove: _remove,
      order: _order,
      append: _append,
      stack,
      ...meta
    } = event;
    const step: TraceStep = {
      ...meta,
      before: previous,
      variables,
      output,
      stack: stack.map((f) => ({
        ...f,
        variables: f.variables.map(variable),
      })),
    };
    previous = variables;
    return step;
  });
  return { steps, duration: result.duration, error: result.error };
}
