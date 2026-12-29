import { Parser } from "./parser";
import {
  CodeError,
  type Access,
  type DataType,
  type Expr,
  type FunctionNode,
  type LanguageAdapter,
  type Position,
  type RunResult,
  type Scalar,
  type Stmt,
  type TraceStep,
  type Variable,
} from "./types";
import { BUILTINS, containerKind, elementType, methodSpec } from "./library";
type Atom = Scalar | bigint;
type Value = Atom | Atom[];
interface Cell {
  id: string;
  name: string;
  type: DataType;
  value: Value;
  readonly?: boolean;
  alias?: Ref;
  iterator?: Iterator;
  capacity?: number;
  sequence?: boolean;
  revision?: number;
  invalidations?: { revision: number; from: number }[];
}
interface RV {
  value: Value;
  type: DataType;
  ref?: Ref;
  iterator?: Iterator;
  items?: RV[];
}
interface Context {
  id: number;
  name: string;
  line: number;
  scopes: Map<string, Cell>[];
  loops: number;
}
interface Ref {
  cell: Cell;
  index?: number;
  revision?: number;
  locked?: boolean;
}
interface Iterator {
  cell: Cell;
  index: number;
  revision: number;
  locked?: boolean;
}
class Signal {
  constructor(
    public kind: "return" | "break" | "continue",
    public value?: RV,
  ) {}
}
const LIMITS = {
  steps: 2500,
  operations: 50000,
  depth: 40,
  array: 256,
  cells: 2000,
  traceBytes: 12_000_000,
  time: 2500,
};
export class Runtime {
  private functions: FunctionNode[] = [];
  private globals = new Map<string, Cell>();
  private contexts: Context[] = [];
  private steps: TraceStep[] = [];
  private serial = 0;
  private frameSerial = 0;
  private operations = 0;
  private traceBytes = 0;
  private output = "";
  private accesses: Access[] = [];
  private started = 0;
  private input: string[] = [];
  private inputIndex = 0;
  private current: Position = { line: 1, column: 1 };
  execute(code: string, input = ""): RunResult {
    this.started = performance.now();
    try {
      const program = new Parser(code).parse();
      this.functions = program.functions;
      this.input = input.trim() ? input.trim().split(/\s+/) : [];
      this.contexts.push({
        id: 0,
        name: "global",
        line: 1,
        scopes: [this.globals],
        loops: 0,
      });
      this.emit(
        { line: 1, column: 1 },
        "start",
        "Sẵn sàng thực thi. Mỗi bước ghi lại một trạng thái của chương trình.",
      );
      for (const s of program.globals) this.statement(s);
      this.call("main", [], {
        line: this.functions.find((f) => f.name === "main")!.line,
        column: 1,
      });
      this.emit(
        this.current,
        "finish",
        "Chương trình đã kết thúc. Bạn có thể quay lại bất kỳ bước nào để xem trạng thái.",
      );
      return { steps: this.steps, duration: performance.now() - this.started };
    } catch (error) {
      const e =
        error instanceof CodeError
          ? error
          : new CodeError(
              error instanceof Signal
                ? "break/continue chỉ hợp lệ bên trong vòng lặp."
                : "Không thể xử lý chương trình trong giới hạn an toàn.",
              this.current.line,
              this.current.column,
            );
      return {
        steps: this.steps,
        error: { message: e.message, line: e.line, column: e.column },
        duration: performance.now() - this.started,
      };
    }
  }
  private guard(pos: Position) {
    this.current = pos;
    if (
      ++this.operations > LIMITS.operations ||
      performance.now() - this.started > LIMITS.time
    )
      this.fail(
        "Vượt giới hạn thực thi; có thể chương trình có vòng lặp vô hạn.",
        pos,
      );
  }
  private fail(message: string, pos = this.current): never {
    throw new CodeError(message, pos.line, pos.column);
  }
  private ctx() {
    return this.contexts[this.contexts.length - 1];
  }
  private cells() {
    return [
      ...this.globals.values(),
      ...this.contexts
        .filter((c) => c.id !== 0)
        .flatMap((c) => c.scopes.flatMap((s) => [...s.values()])),
    ];
  }
  private variables(): Variable[] {
    return this.cells().map((c) => ({
      id: c.id,
      name: c.name,
      type:
        (c.readonly ? "const " : "") +
        c.type +
        (c.sequence ? `[${(c.value as Atom[]).length}]` : "") +
        (c.alias ? " &" : ""),
      value: c.iterator
        ? `${c.iterator.cell.name}.begin() + ${c.iterator.index}`
        : this.snapshot(c.value),
      container: containerKind(c.type),
      capacity:
        containerKind(c.type) === "vector"
          ? this.normalize({ cell: c }).cell.capacity
          : undefined,
      referenceTo: c.alias ? this.refLabel(c.alias) : undefined,
      readonly: c.readonly,
      scope:
        this.contexts.find((ctx) =>
          ctx.scopes.some((s) => [...s.values()].includes(c)),
        )?.name ?? "global",
      address: `0x${(4096 + Number(this.normalize({ cell: c }).cell.id) * 16 + (this.normalize({ cell: c }).index ?? 0) * 8).toString(16).toUpperCase()}`,
    }));
  }
  private snapshot(value: Value): Scalar | Scalar[] {
    return Array.isArray(value)
      ? value.map((v) => (typeof v === "bigint" ? v.toString() : v))
      : typeof value === "bigint"
        ? value.toString()
        : value;
  }
  private normalize(ref: Ref): Ref {
    let { cell, index, revision, locked } = ref;
    locked = locked || cell.readonly;
    while (cell.alias) {
      const alias = cell.alias;
      if (index !== undefined && alias.index !== undefined)
        this.fail("Không thể truy cập hai chiều qua tham chiếu.");
      index = index ?? alias.index;
      revision = revision ?? alias.revision;
      locked = locked || alias.locked || alias.cell.readonly;
      cell = alias.cell;
    }
    return { cell, index, revision, locked };
  }
  private validate(ref: Ref) {
    const r = this.normalize(ref);
    if (
      r.index !== undefined &&
      r.revision !== undefined &&
      (r.cell.invalidations ?? []).some(
        (change) => change.revision > r.revision! && r.index! >= change.from,
      )
    )
      this.fail(
        "Iterator hoặc tham chiếu phần tử đã mất hiệu lực sau khi container thay đổi.",
      );
    return r;
  }
  private mutable(ref: Ref) {
    const r = this.validate(ref);
    if (r.locked) this.fail("Không thể thay đổi biến hoặc phần tử const.");
    return r;
  }
  private invalidate(cell: Cell, from: number) {
    cell.revision = (cell.revision ?? 0) + 1;
    (cell.invalidations ??= []).push({ revision: cell.revision, from });
  }
  private refLabel(ref: Ref) {
    const r = this.normalize(ref);
    return r.cell.name + (r.index === undefined ? "" : `[${r.index}]`);
  }
  private budget() {
    if (
      this.cells()
        .filter((c) => !c.alias)
        .reduce(
          (sum, c) => sum + (Array.isArray(c.value) ? c.value.length : 1),
          0,
        ) > LIMITS.cells
    )
      this.fail("Vượt giới hạn 2.000 ô dữ liệu.");
  }
  private zero(type: DataType): RV {
    return type === "string"
      ? { type, value: "" }
      : type === "long long" || type === "size_t"
        ? { type, value: 0n }
        : { type: "int", value: 0 };
  }
  private emit(
    pos: Position,
    event: string,
    explanation: string,
    condition?: boolean,
  ) {
    this.guard(pos);
    if (this.steps.length >= LIMITS.steps)
      this.fail(
        `Vượt giới hạn ${LIMITS.steps} bước. Hãy giảm kích thước dữ liệu hoặc kiểm tra vòng lặp.`,
        pos,
      );
    const variables = this.variables(),
      before = this.steps.at(-1)?.variables ?? [];
    const changes = variables
      .filter(
        (v) =>
          JSON.stringify(before.find((b) => b.id === v.id)?.value) !==
            JSON.stringify(v.value) ||
          before.find((b) => b.id === v.id)?.capacity !== v.capacity,
      )
      .map((v) => v.id);
    const stack = this.contexts
      .filter((c) => c.id !== 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        line: c.line,
        variables: variables.filter((v) =>
          c.scopes.some((s) =>
            [...s.values()].some((cell) => cell.id === v.id),
          ),
        ),
      }));
    const step: TraceStep = {
      ...pos,
      id: this.steps.length,
      event,
      scope: this.ctx().name,
      before,
      variables,
      stack,
      changes,
      output: this.output,
      explanation,
      condition,
      accesses: [...this.accesses],
    };
    this.accesses = [];
    this.traceBytes += JSON.stringify(step).length * 2;
    if (this.traceBytes > LIMITS.traceBytes)
      this.fail("Lịch sử vượt giới hạn 12 MB. Hãy dùng dữ liệu nhỏ hơn.", pos);
    this.steps.push(step);
  }
  private lookup(name: string): Cell {
    const found = this.findCell(name);
    if (found) return found;
    return this.fail(`Biến “${name}” chưa được khai báo.`);
  }
  private findCell(name: string): Cell | undefined {
    for (const scope of [...this.ctx().scopes].reverse()) {
      const c = scope.get(name);
      if (c) return c;
    }
    const global = this.globals.get(name);
    if (global) return global;
    return undefined;
  }
  private cast(value: RV, type: DataType): Value {
    if (containerKind(type)) {
      if (!Array.isArray(value.value))
        this.fail(`Cần dữ liệu container cho ${type}.`);
      if (value.value.length > LIMITS.array)
        this.fail("Container vượt giới hạn 256 phần tử.");
      if (
        containerKind(type) !== "vector" &&
        value.type === "initializer" &&
        value.value.length
      )
        this.fail("stack, queue và priority_queue hiện hỗ trợ khởi tạo rỗng.");
      if (value.type !== type && value.type !== "initializer")
        this.fail(`Không thể chuyển ${value.type} thành ${type}.`);
      const elem = elementType(type);
      return value.value.map(
        (v, i) =>
          this.cast(
            value.items?.[i] ?? { type: elementType(value.type), value: v },
            elem,
          ) as Atom,
      );
    }
    if (["iterator", "function", "comparator"].includes(type)) {
      if (value.type !== type) this.fail("Không thể gán giá trị này.");
      return value.value;
    }
    if (
      Array.isArray(value.value) ||
      containerKind(value.type) ||
      ["iterator", "function", "comparator", "initializer"].includes(value.type)
    )
      this.fail("Không thể chuyển container hoặc iterator thành giá trị đơn.");
    if (value.type === "void" || value.value === null)
      this.fail("Không thể dùng giá trị void hoặc chưa khởi tạo.");
    if (type === "string") {
      if (value.type !== "string") this.fail("string chỉ nhận giá trị chuỗi.");
      if (String(value.value).length > 2048)
        this.fail("Chuỗi vượt giới hạn 2.048 ký tự.");
      return String(value.value);
    }
    if (type === "void") this.fail("Không thể gán giá trị cho void.");
    if (value.type === "string")
      this.fail("Không thể chuyển chuỗi thành kiểu số.");
    if (type === "long long" || type === "size_t") {
      const raw =
        value.type === "char"
          ? BigInt(String(value.value).charCodeAt(0))
          : typeof value.value === "bigint"
            ? value.value
            : BigInt(Math.trunc(Number(value.value)));
      if (type === "size_t") return BigInt.asUintN(64, raw);
      if (raw < -9223372036854775808n || raw > 9223372036854775807n)
        this.fail("Tràn số long long 64 bit.");
      return raw;
    }
    const n =
      value.type === "char"
        ? String(value.value).charCodeAt(0)
        : Number(value.value);
    if (!Number.isFinite(n)) this.fail("Kết quả số không hữu hạn.");
    if (type === "bool") return !!n;
    if (type === "char") {
      if (n < 0 || n > 127) this.fail("MVP chỉ hỗ trợ char ASCII (0–127).");
      return String.fromCharCode(Math.trunc(n));
    }
    if (type === "int") {
      const v = Math.trunc(n);
      if (v < -2147483648 || v > 2147483647) this.fail("Tràn số int 32 bit.");
      return v;
    }
    const converted = type === "float" ? Math.fround(n) : n;
    if (!Number.isFinite(converted)) this.fail("Tràn phạm vi float.");
    return converted;
  }
  private numeric(r: RV) {
    if (
      Array.isArray(r.value) ||
      r.value === null ||
      r.type === "void" ||
      r.type === "string" ||
      ["iterator", "function", "comparator", "initializer"].includes(r.type)
    )
      this.fail("Phép toán cần giá trị số, bool hoặc char.");
    return r.type === "char" ? String(r.value).charCodeAt(0) : Number(r.value);
  }
  private truth(r: RV) {
    return this.numeric(r) !== 0;
  }
  private ref(e: Expr): Ref {
    this.guard(e);
    if (e.kind === "name") {
      const cell = this.lookup(e.name);
      return { cell };
    }
    if (e.kind === "index") {
      const target = this.eval(e.target);
      if (!target.ref)
        this.fail("Cần một container có tên hoặc tham chiếu hợp lệ.", e);
      const base = this.validate(target.ref),
        cell = base.cell,
        index = this.numeric(this.eval(e.index));
      if (cell.type === "string") this.sequence(cell);
      if (!Array.isArray(cell.value) && typeof cell.value !== "string")
        this.fail(
          "Chỉ hỗ trợ truy cập chỉ số của mảng, vector hoặc string.",
          e,
        );
      if (containerKind(cell.type) && containerKind(cell.type) !== "vector")
        this.fail("Container này không có toán tử [].", e);
      if (!Number.isInteger(index) || index < 0 || index >= cell.value.length)
        this.fail(
          `Chỉ số ${index} nằm ngoài mảng ${cell.name}[0..${cell.value.length - 1}].`,
          e,
        );
      return { cell, index, revision: cell.revision ?? 0, locked: base.locked };
    }
    if (e.kind === "unary" && e.op === "*") {
      const value = this.eval(e.expr);
      if (!value.iterator) this.fail("Chỉ hỗ trợ giải tham chiếu iterator.", e);
      const iterator = this.validIterator(value.iterator);
      if (iterator.index === this.sequence(iterator.cell).length)
        this.fail("Không được giải tham chiếu iterator end().", e);
      return {
        cell: iterator.cell,
        index: iterator.index,
        revision: iterator.revision,
        locked: iterator.locked,
      };
    }
    if (
      e.kind === "method" &&
      ["at", "front", "back", "top"].includes(e.name)
    ) {
      const value = this.method(e);
      if (!value.ref) this.fail("Kết quả này không phải lvalue.", e);
      return value.ref;
    }
    return this.fail("Vế trái phải là biến hoặc phần tử mảng.", e);
  }
  private read(ref: Ref): RV {
    const original = ref;
    ref = this.validate(ref);
    if (ref.index === undefined && ref.cell.iterator)
      return {
        type: "iterator",
        value: null,
        iterator: { ...ref.cell.iterator },
        ref: original,
      };
    const value =
      ref.index === undefined
        ? ref.cell.value
        : (ref.cell.value as Atom[] | string)[ref.index];
    if (value === null)
      this.fail(`Đọc biến “${ref.cell.name}” chưa được khởi tạo.`);
    if (ref.index !== undefined)
      this.accesses.push({
        name: ref.cell.name,
        index: ref.index,
        mode: "read",
      });
    return {
      value,
      type:
        ref.index === undefined
          ? ref.cell.type
          : ref.cell.type === "string"
            ? "char"
            : elementType(ref.cell.type),
      ref: { ...ref },
    };
  }
  private write(ref: Ref, value: RV) {
    ref = this.mutable(ref);
    const type =
      ref.index === undefined
        ? ref.cell.type
        : ref.cell.type === "string"
          ? "char"
          : elementType(ref.cell.type);
    if (ref.index === undefined && ref.cell.sequence)
      this.fail("Không thể gán trực tiếp toàn bộ mảng.");
    const v = this.cast(value, type);
    if (ref.index === undefined) {
      ref.cell.value = v;
      if (value.iterator) ref.cell.iterator = { ...value.iterator };
      if (containerKind(type) === "vector") {
        ref.cell.capacity = (v as Atom[]).length;
        this.invalidate(ref.cell, 0);
      }
    } else {
      if (typeof ref.cell.value === "string") {
        ref.cell.value =
          ref.cell.value.slice(0, ref.index) +
          String(v) +
          ref.cell.value.slice(ref.index + 1);
      } else (ref.cell.value as Atom[])[ref.index] = v as Atom;
      this.accesses.push({
        name: ref.cell.name,
        index: ref.index,
        mode: "write",
      });
    }
    this.budget();
    return {
      value: v,
      type,
      ref,
      iterator: value.iterator ? { ...value.iterator } : undefined,
    };
  }
  private binary(op: string, a: RV, b: RV): RV {
    if (
      a.iterator ||
      b.iterator ||
      (Array.isArray(a.value) && a.ref?.cell.sequence) ||
      (Array.isArray(b.value) && b.ref?.cell.sequence)
    )
      return this.iteratorBinary(op, a, b);
    if (Array.isArray(a.value) || Array.isArray(b.value)) {
      if (
        !Array.isArray(a.value) ||
        !Array.isArray(b.value) ||
        a.type !== b.type ||
        !containerKind(a.type) ||
        containerKind(a.type) === "priority_queue" ||
        !["==", "!=", "<", ">", "<=", ">="].includes(op)
      )
        this.fail("Phép toán container này chưa được hỗ trợ.");
      let compare = 0;
      for (
        let i = 0;
        i < Math.min(a.value.length, b.value.length) && !compare;
        i++
      )
        compare = this.compare(
          { type: elementType(a.type), value: a.value[i] },
          { type: elementType(b.type), value: b.value[i] },
        );
      if (!compare) compare = a.value.length - b.value.length;
      return {
        type: "bool",
        value:
          op === "=="
            ? compare === 0
            : op === "!="
              ? compare !== 0
              : op === "<"
                ? compare < 0
                : op === ">"
                  ? compare > 0
                  : op === "<="
                    ? compare <= 0
                    : compare >= 0,
      };
    }
    if (a.type === "string" || b.type === "string") {
      if (
        op === "+" &&
        ((a.type === "string" && b.type === "char") ||
          (a.type === "char" && b.type === "string"))
      ) {
        const value = String(a.value) + String(b.value);
        if (value.length > 2048) this.fail("Chuỗi vượt giới hạn 2.048 ký tự.");
        return { type: "string", value };
      }
      if (a.type !== b.type)
        this.fail("Không hỗ trợ phép toán giữa string và kiểu khác.");
      if (op === "+") {
        const value = String(a.value) + String(b.value);
        if (value.length > 2048) this.fail("Chuỗi vượt giới hạn 2.048 ký tự.");
        return { type: "string", value };
      }
      if (["==", "!=", "<", ">", "<=", ">="].includes(op)) {
        const order = this.compare(a, b);
        return {
          type: "bool",
          value:
            op === "=="
              ? order === 0
              : op === "!="
                ? order !== 0
                : op === "<"
                  ? order < 0
                  : op === ">"
                    ? order > 0
                    : op === "<="
                      ? order <= 0
                      : order >= 0,
        };
      }
      this.fail("Phép toán string chưa được hỗ trợ.");
    }
    if (
      (["long long", "size_t"].includes(a.type) ||
        ["long long", "size_t"].includes(b.type)) &&
      !["float", "double"].includes(a.type) &&
      !["float", "double"].includes(b.type)
    ) {
      const type =
        a.type === "size_t" || b.type === "size_t" ? "size_t" : "long long";
      const x = this.cast(a, type) as bigint,
        y = this.cast(b, type) as bigint;
      if (["==", "!=", "<", ">", "<=", ">="].includes(op))
        return {
          type: "bool",
          value:
            op === "=="
              ? x === y
              : op === "!="
                ? x !== y
                : op === "<"
                  ? x < y
                  : op === ">"
                    ? x > y
                    : op === "<="
                      ? x <= y
                      : x >= y,
        };
      if ((op === "/" || op === "%") && y === 0n)
        this.fail("Không thể chia cho 0.");
      const value =
        op === "+"
          ? x + y
          : op === "-"
            ? x - y
            : op === "*"
              ? x * y
              : op === "/"
                ? x / y
                : x % y;
      return { type, value: this.cast({ type, value }, type) };
    }
    const x = this.numeric(a),
      y = this.numeric(b);
    if (["==", "!=", "<", ">", "<=", ">="].includes(op))
      return {
        type: "bool",
        value:
          op === "=="
            ? x === y
            : op === "!="
              ? x !== y
              : op === "<"
                ? x < y
                : op === ">"
                  ? x > y
                  : op === "<="
                    ? x <= y
                    : x >= y,
      };
    const type: DataType =
      a.type === "double" || b.type === "double"
        ? "double"
        : a.type === "float" || b.type === "float"
          ? "float"
          : "int";
    if ((op === "/" || op === "%") && y === 0)
      this.fail("Không thể chia cho 0.");
    if (op === "%" && type !== "int")
      this.fail("Phép % chỉ áp dụng cho số nguyên.");
    const value =
      op === "+"
        ? x + y
        : op === "-"
          ? x - y
          : op === "*"
            ? x * y
            : op === "/"
              ? type === "int"
                ? Math.trunc(x / y)
                : x / y
              : x % y;
    return { type, value: this.cast({ type, value }, type) };
  }
  private eval(e: Expr): RV {
    this.guard(e);
    switch (e.kind) {
      case "literal":
        return {
          value:
            e.type === "long long" || e.type === "size_t"
              ? BigInt(String(e.value))
              : e.value,
          type: e.type,
        };
      case "name":
        if (this.findCell(e.name)) return this.read(this.ref(e));
        if (e.name === "endl" || e.name === "std::endl")
          return { value: "\n", type: "string" };
        if (["INT_MAX", "INT_MIN", "LLONG_MAX", "LLONG_MIN"].includes(e.name))
          return {
            type: e.name.startsWith("LL") ? "long long" : "int",
            value: (
              {
                INT_MAX: 2147483647,
                INT_MIN: -2147483648,
                LLONG_MAX: 9223372036854775807n,
                LLONG_MIN: -9223372036854775808n,
              } as Record<string, Atom>
            )[e.name],
          };
        if (this.functions.some((f) => f.name === e.name))
          return { type: "function", value: e.name };
        return this.read(this.ref(e));
      case "index":
        return this.read(this.ref(e));
      case "unary": {
        if (e.op === "*") return this.read(this.ref(e));
        if (e.op === "++" || e.op === "--") {
          const ref = this.ref(e.expr),
            old = this.read(ref),
            next = this.write(
              ref,
              this.binary(e.op === "++" ? "+" : "-", old, {
                type: "int",
                value: 1,
              }),
            );
          return e.postfix ? old : next;
        }
        const v = this.eval(e.expr);
        if (e.op === "!") return { type: "bool", value: !this.truth(v) };
        if (v.type === "long long" || v.type === "size_t")
          return {
            type: v.type,
            value: this.cast(
              {
                type: v.type,
                value: e.op === "-" ? -(v.value as bigint) : v.value,
              },
              v.type,
            ),
          };
        const type = v.type === "float" || v.type === "double" ? v.type : "int";
        return {
          type,
          value: this.cast(
            { type, value: (e.op === "-" ? -1 : 1) * this.numeric(v) },
            type,
          ),
        };
      }
      case "binary": {
        if (["=", "+=", "-=", "*=", "/=", "%="].includes(e.op)) {
          const ref = this.ref(e.left);
          const a = e.op === "=" ? undefined : this.read(ref);
          const b = this.eval(e.right);
          return this.write(ref, a ? this.binary(e.op[0], a, b) : b);
        }
        const a = this.eval(e.left);
        if (e.op === "&&")
          return {
            type: "bool",
            value: this.truth(a) && this.truth(this.eval(e.right)),
          };
        if (e.op === "||")
          return {
            type: "bool",
            value: this.truth(a) || this.truth(this.eval(e.right)),
          };
        return this.binary(e.op, a, this.eval(e.right));
      }
      case "call": {
        const name = e.name.replace(/^std::/, "");
        const binding = e.name.startsWith("std::")
          ? undefined
          : this.findCell(name);
        if (binding) {
          if (binding.type !== "function")
            this.fail(`“${name}” là biến, không phải hàm.`, e);
          return this.call(
            String(binding.value),
            e.args.map((a) => this.eval(a)),
            e,
          );
        }
        if (
          !e.name.startsWith("std::") &&
          this.functions.some((f) => f.name === name)
        )
          return this.call(
            name,
            e.args.map((a) => this.eval(a)),
            e,
          );
        if (/^greater<|^less</.test(name)) {
          if (e.args.length)
            this.fail("Comparator greater/less không có đối số khởi tạo.", e);
          return { type: "comparator", value: name };
        }
        if (BUILTINS.has(name) && name !== "swap")
          return this.builtin(
            name,
            e.args.map((a) => this.eval(a)),
            e,
          );
        if (name === "swap") {
          if (e.args.length !== 2) this.fail("swap cần hai đối số.", e);
          const a = this.ref(e.args[0]),
            b = this.ref(e.args[1]);
          const av = this.read(a),
            bv = this.read(b);
          if (
            av.type !== bv.type ||
            Array.isArray(av.value) ||
            Array.isArray(bv.value)
          )
            this.fail("swap cần hai giá trị cùng kiểu.", e);
          this.write(a, bv);
          this.write(b, av);
          this.emit(
            e,
            "swap",
            `Hoán đổi ${this.label(e.args[0])} = ${this.show(av.value)} và ${this.label(e.args[1])} = ${this.show(bv.value)}.`,
          );
          return { type: "void", value: null };
        }
        return this.call(
          e.name,
          e.args.map((a) => this.eval(a)),
          e,
        );
      }
      case "method":
        return this.method(e);
      case "construct":
        return this.construct(
          e.type,
          e.args.map((a) => this.eval(a)),
          e,
        );
      case "list": {
        const items = e.items.map((a) => this.eval(a));
        return {
          type: "initializer",
          value: items.map((v) => {
            if (Array.isArray(v.value))
              this.fail("Chưa hỗ trợ danh sách lồng nhau.", e);
            return v.value;
          }),
          items,
        };
      }
      case "sequence": {
        let value: RV = { type: "void", value: null };
        for (const item of e.items) value = this.eval(item);
        return value;
      }
    }
  }
  private show(value: Value) {
    return Array.isArray(value)
      ? `[${value.map((v) => (v === null ? "?" : v)).join(", ")}]`
      : value === null
        ? "chưa khởi tạo"
        : typeof value === "bigint"
          ? value.toString()
          : JSON.stringify(value);
  }
  private label(e: Expr): string {
    if (e.kind === "name") return e.name;
    if (e.kind === "literal") return this.show(e.value);
    if (e.kind === "index")
      return `${this.label(e.target)}[${this.label(e.index)}]`;
    if (e.kind === "binary")
      return `${this.label(e.left)} ${e.op} ${this.label(e.right)}`;
    if (e.kind === "unary")
      return e.postfix
        ? `${this.label(e.expr)}${e.op}`
        : `${e.op}${this.label(e.expr)}`;
    if (e.kind === "method")
      return `${this.label(e.target)}.${e.name}(${e.args.map((a) => this.label(a)).join(", ")})`;
    if (e.kind === "list" || e.kind === "sequence")
      return e.items.map((a) => this.label(a)).join(", ");
    return `${e.kind === "construct" ? e.type : e.name}(${e.args.map((a) => this.label(a)).join(", ")})`;
  }
  private condition(e: Expr, pos: Position, iteration?: number) {
    const result = this.truth(this.eval(e));
    const names = new Set<string>();
    const walk = (x: Expr) => {
      if (x.kind === "name" && x.name !== "endl") names.add(x.name);
      if (x.kind === "binary") {
        walk(x.left);
        walk(x.right);
      }
      if (x.kind === "index") {
        walk(x.target);
        walk(x.index);
      }
      if (x.kind === "unary") walk(x.expr);
      if (x.kind === "method") walk(x.target);
    };
    walk(e);
    const values = [...names]
      .map((n) => `${n} = ${this.show(this.lookup(n).value)}`)
      .join("; ");
    this.emit(
      pos,
      "condition",
      `Kiểm tra ${this.label(e)}${values ? ` (${values})` : ""}: ${iteration === undefined ? (result ? "đúng — thực hiện nhánh bên trong." : "sai — bỏ qua nhánh này.") : result ? `đúng — bắt đầu lượt lặp ${iteration + 1}.` : `sai — kết thúc sau ${iteration} lượt lặp.`}`,
      result,
    );
    return result;
  }
  private declare(s: Extract<Stmt, { kind: "declare" }>) {
    if (
      s.readonly &&
      !s.init &&
      !s.args &&
      !s.items &&
      !containerKind(s.type) &&
      s.type !== "string"
    )
      this.fail("const cần được khởi tạo.", s);
    const scope = this.ctx().scopes.at(-1)!;
    if (scope.has(s.name))
      this.fail(`Biến “${s.name}” đã có trong phạm vi này.`, s);
    if (
      this.functions.some((f) => f.name === s.name) ||
      ["swap", "endl", "main"].includes(s.name)
    )
      this.fail("Tên biến trùng tên hàm hoặc tên dành riêng.", s);
    let value: Value = null,
      type = s.type,
      iterator: Iterator | undefined;
    let initial = s.init ? this.eval(s.init) : undefined;
    if (type === "auto") {
      if (!initial || initial.type === "initializer")
        this.fail("auto cần một biểu thức khởi tạo có kiểu rõ ràng.", s);
      type = initial.type;
    }
    if (s.ref) {
      if (!initial) this.fail("Tham chiếu phải được khởi tạo.", s);
      const cell = this.makeBinding(
        s.name,
        type,
        initial,
        true,
        !!s.readonly,
        s,
      );
      scope.set(s.name, cell);
      this.emit(
        s,
        "declare",
        `Khai báo tham chiếu ${s.name} tới ${cell.alias ? this.refLabel(cell.alias) : "giá trị tạm const"}.`,
      );
      return;
    }
    if (containerKind(type)) {
      if (s.size) this.fail("Chưa hỗ trợ mảng các container.", s);
      if (
        containerKind(type) !== "vector" &&
        (s.items?.length ||
          (initial?.type === "initializer" && initial.items?.length))
      )
        this.fail(
          "stack, queue và priority_queue hiện hỗ trợ khởi tạo rỗng.",
          s,
        );
      initial =
        initial ??
        (s.items
          ? this.eval({ ...s, kind: "list", items: s.items })
          : this.construct(
              type,
              (s.args ?? []).map((a) => this.eval(a)),
              s,
            ));
      value = this.cast(initial, type);
    } else if (s.args) {
      if (s.args.length !== 1)
        this.fail("Khởi tạo kiểu cơ bản bằng ngoặc cần đúng 1 đối số.", s);
      value = this.cast(this.eval(s.args[0]), type);
    } else if (s.size) {
      const size = this.numeric(this.eval(s.size));
      if (!Number.isInteger(size) || size < 1 || size > LIMITS.array)
        this.fail(
          `Kích thước mảng phải là số nguyên từ 1 đến ${LIMITS.array}.`,
          s,
        );
      if (s.items && s.items.length > size)
        this.fail("Có nhiều giá trị khởi tạo hơn kích thước mảng.", s);
      const zero: RV =
        s.type === "string"
          ? { type: "string", value: "" }
          : { type: "int", value: 0 };
      value = Array.from(
        { length: size },
        (_, i) =>
          (s.items
            ? this.cast(s.items[i] ? this.eval(s.items[i]) : zero, s.type)
            : this.ctx().id === 0
              ? this.cast(zero, s.type)
              : null) as Atom,
      );
    } else if (initial) {
      value = this.cast(initial, type);
      iterator = initial.iterator ? { ...initial.iterator } : undefined;
    } else if (this.ctx().id === 0 || type === "string")
      value = this.cast(
        s.type === "string"
          ? { type: "string", value: "" }
          : { type: "int", value: 0 },
        type,
      );
    const cell: Cell = {
      id: String(++this.serial),
      name: s.name,
      type,
      value,
      readonly: s.readonly,
      sequence: !!s.size,
      capacity:
        containerKind(type) === "vector" ? (value as Atom[]).length : undefined,
      iterator,
    };
    scope.set(s.name, cell);
    if (s.readonly && value === null) this.fail("const cần được khởi tạo.", s);
    this.budget();
    this.emit(
      s,
      "declare",
      `Khai báo ${s.name} kiểu ${type}${s.size ? `[${(value as Atom[]).length}]` : ""}, giá trị ${iterator ? "iterator tại " + iterator.index : this.show(value)}.`,
    );
  }
  private scoped(body: Stmt) {
    this.ctx().scopes.push(new Map());
    try {
      this.statement(body);
    } finally {
      this.ctx().scopes.pop();
    }
  }
  private statement(s: Stmt): void {
    this.guard(s);
    this.ctx().line = s.line;
    switch (s.kind) {
      case "empty":
        return;
      case "block":
        this.ctx().scopes.push(new Map());
        try {
          for (const child of s.body) this.statement(child);
        } finally {
          this.ctx().scopes.pop();
        }
        return;
      case "declare":
        this.declare(s);
        return;
      case "declarations":
        for (const child of s.body) this.statement(child);
        return;
      case "range-for": {
        const target = this.eval(s.target);
        if (!target.ref)
          this.fail("Range-for cần mảng, vector hoặc string có tên.", s);
        const ref = this.validate(target.ref),
          cell = ref.cell;
        if (containerKind(cell.type) && containerKind(cell.type) !== "vector")
          this.fail("Range-for chỉ hỗ trợ mảng, vector và string.", s);
        const end: Iterator = {
          cell,
          index: this.sequence(cell).length,
          revision: cell.revision ?? 0,
          locked: ref.locked,
        };
        this.ctx().loops++;
        try {
          for (let i = 0; ; i++) {
            this.validIterator(end);
            if (i >= end.index) break;
            this.guard(s);
            const element = this.read({
              cell,
              index: i,
              revision: end.revision,
              locked: ref.locked,
            });
            const type = s.type === "auto" ? element.type : s.type;
            this.ctx().scopes.push(new Map());
            try {
              this.ctx()
                .scopes.at(-1)!
                .set(
                  s.name,
                  this.makeBinding(
                    s.name,
                    type,
                    element,
                    !!s.ref,
                    !!s.readonly,
                    s,
                  ),
                );
              this.emit(
                s,
                "range-for",
                `Lượt ${i + 1}: ${s.name} ${s.ref ? "tham chiếu tới" : "nhận bản sao của"} ${cell.name}[${i}] = ${this.show(element.value)}.`,
              );
              this.statement(s.body);
            } catch (signal) {
              if (!(signal instanceof Signal)) throw signal;
              if (signal.kind === "break") break;
              if (signal.kind !== "continue") throw signal;
            } finally {
              this.ctx().scopes.pop();
            }
          }
        } finally {
          this.ctx().loops--;
        }
        this.emit(s, "range-end", "Kết thúc vòng lặp range-for.");
        return;
      }
      case "expr": {
        const value = this.eval(s.expr);
        this.emit(
          s,
          "expression",
          `Thực hiện ${this.label(s.expr)}${value.type === "void" ? "." : `; kết quả ${this.show(value.value)}.`}`,
        );
        return;
      }
      case "if":
        if (this.condition(s.test, s)) this.scoped(s.then);
        else if (s.otherwise) this.scoped(s.otherwise);
        return;
      case "for":
      case "while": {
        this.ctx().scopes.push(new Map());
        this.ctx().loops++;
        try {
          if (s.kind === "for" && s.init) this.statement(s.init);
          let iteration = 0;
          while (
            s.test
              ? this.condition(s.test, s, iteration++)
              : this.condition(
                  {
                    kind: "literal",
                    value: true,
                    type: "bool",
                    line: s.line,
                    column: s.column,
                  },
                  s,
                  iteration++,
                )
          ) {
            try {
              this.scoped(s.body);
            } catch (signal) {
              if (!(signal instanceof Signal)) throw signal;
              if (signal.kind === "break") break;
              if (signal.kind !== "continue") throw signal;
            }
            if (s.kind === "for" && s.update) {
              this.eval(s.update);
              this.emit(
                s.update,
                "update",
                `Cập nhật vòng lặp: ${this.label(s.update)}.`,
              );
            }
          }
        } finally {
          this.ctx().loops--;
          this.ctx().scopes.pop();
        }
        return;
      }
      case "return": {
        const value = s.expr
          ? this.eval(s.expr)
          : { type: "void" as const, value: null };
        this.emit(
          s,
          "return",
          `Hàm ${this.ctx().name} trả về ${this.show(value.value)}.`,
        );
        throw new Signal("return", value);
      }
      case "break":
      case "continue":
        if (!this.ctx().loops)
          this.fail(`${s.kind} chỉ hợp lệ trong vòng lặp.`, s);
        this.emit(
          s,
          s.kind,
          s.kind === "break"
            ? "Thoát khỏi vòng lặp gần nhất."
            : "Bỏ qua phần còn lại của lượt lặp này.",
        );
        throw new Signal(s.kind);
      case "output": {
        const text = s.values
          .map((e) => {
            const v = this.eval(e);
            if (
              v.type === "void" ||
              Array.isArray(v.value) ||
              ["iterator", "function", "comparator"].includes(v.type)
            )
              this.fail(
                "Không thể xuất void, toàn bộ mảng/container hoặc iterator.",
                e,
              );
            return v.type === "bool"
              ? v.value
                ? "1"
                : "0"
              : typeof v.value === "number" && !Number.isInteger(v.value)
                ? Number(v.value.toPrecision(6)).toString()
                : String(v.value);
          })
          .join("");
        this.output += text;
        if (this.output.length > 10000)
          this.fail("Output vượt giới hạn 10.000 ký tự.", s);
        this.emit(s, "output", `Xuất ra console: ${JSON.stringify(text)}.`);
        return;
      }
      case "input": {
        const messages: string[] = [];
        for (const e of s.targets) {
          const ref = this.ref(e),
            token = this.input[this.inputIndex++];
          if (token === undefined)
            this.fail(
              "Thiếu dữ liệu đầu vào. Điền đủ giá trị trong ô stdin rồi chạy lại.",
              e,
            );
          const r = this.validate(ref),
            type =
              r.index === undefined
                ? r.cell.type
                : r.cell.type === "string"
                  ? "char"
                  : elementType(r.cell.type);
          if (Array.isArray(r.cell.value) && r.index === undefined)
            this.fail(
              "cin cần phần tử cụ thể, không nhập toàn bộ container.",
              e,
            );
          let value: Atom = token;
          if (type === "char") {
            value = token[0];
            if (token.length > 1) {
              this.inputIndex--;
              this.input[this.inputIndex] = token.slice(1);
            }
          } else if (type === "long long" || type === "size_t") {
            if (!/^[+-]?\d+$/.test(token))
              this.fail("Input số nguyên 64 bit không hợp lệ.", e);
            value = BigInt(token);
          } else if (type !== "string") {
            if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(token))
              this.fail(`Input “${token}” không phải số hợp lệ.`, e);
            value = Number(token);
            if (type === "int" && !Number.isInteger(value))
              this.fail("Input int phải là số nguyên.", e);
            if (type === "bool" && value !== 0 && value !== 1)
              this.fail("Input bool chỉ nhận 0 hoặc 1.", e);
          }
          this.write(ref, {
            type:
              type === "string"
                ? "string"
                : type === "char"
                  ? "char"
                  : type === "long long" || type === "size_t"
                    ? type
                    : "double",
            value,
          });
          messages.push(`${this.label(e)} = ${value}`);
        }
        this.emit(s, "input", `Đọc dữ liệu đầu vào: ${messages.join("; ")}.`);
        return;
      }
    }
  }
  private call(name: string, args: RV[], pos: Position): RV {
    this.guard(pos);
    if (this.contexts.length > LIMITS.depth)
      this.fail(`Vượt giới hạn ${LIMITS.depth} lời gọi hàm lồng nhau.`, pos);
    const fn = this.functions.find((f) => f.name === name);
    if (!fn)
      this.fail(
        `Hàm “${name}” chưa được định nghĩa hoặc chưa được hỗ trợ.`,
        pos,
      );
    if (args.length !== fn.params.length)
      this.fail(`Hàm ${name} cần ${fn.params.length} đối số.`, pos);
    const scope = new Map<string, Cell>();
    for (let i = 0; i < fn.params.length; i++) {
      const p = fn.params[i];
      if (scope.has(p.name)) this.fail("Tên tham số trùng lặp.", pos);
      scope.set(
        p.name,
        this.makeBinding(p.name, p.type, args[i], !!p.ref, !!p.readonly, pos),
      );
    }
    this.contexts.push({
      id: ++this.frameSerial,
      name,
      line: fn.line,
      scopes: [scope],
      loops: 0,
    });
    this.emit(
      pos,
      "call",
      `Gọi hàm ${name}(${args.map((a) => this.show(a.value)).join(", ")}). Thêm một khung vào call stack.`,
    );
    let result: RV = { type: "void", value: null };
    try {
      this.statement(fn.body);
      if (fn.type !== "void" && name !== "main")
        this.fail(`Hàm ${name} kết thúc mà không return.`, fn);
      if (name === "main") result = { type: "int", value: 0 };
    } catch (signal) {
      if (!(signal instanceof Signal) || signal.kind !== "return") throw signal;
      result = signal.value!;
    }
    if (fn.type === "void") {
      if (result.type !== "void")
        this.fail("Hàm void không được trả về giá trị.", fn);
    } else result = { type: fn.type, value: this.cast(result, fn.type) };
    this.contexts.pop();
    this.emit(
      pos,
      "resume",
      `Kết thúc hàm ${name}; quay về ${this.ctx().name}, giá trị trả về ${this.show(result.value)}.`,
    );
    return result;
  }
  private makeBinding(
    name: string,
    type: DataType,
    value: RV,
    reference: boolean,
    readonly: boolean,
    pos: Position,
  ): Cell {
    const cell: Cell = {
      id: String(++this.serial),
      name,
      type,
      value: null,
      readonly,
    };
    if (reference) {
      const ref = value.ref ? this.validate(value.ref) : undefined;
      const proxy =
        ref?.index !== undefined && ref.cell.type === "vector<bool>";
      if (
        ref &&
        value.type === type &&
        !proxy &&
        (!Array.isArray(value.value) || !!containerKind(type))
      ) {
        if (!readonly && ref.locked)
          this.fail(
            "Không thể gắn tham chiếu không const tới dữ liệu const.",
            pos,
          );
        cell.alias = ref;
        Object.defineProperty(cell, "value", {
          enumerable: true,
          get: () =>
            ref.index === undefined
              ? ref.cell.value
              : (ref.cell.value as Atom[] | string)[ref.index],
          set: (next: Value) => {
            if (ref.index === undefined) ref.cell.value = next;
            else if (typeof ref.cell.value === "string")
              ref.cell.value =
                ref.cell.value.slice(0, ref.index) +
                String(next) +
                ref.cell.value.slice(ref.index + 1);
            else (ref.cell.value as Atom[])[ref.index] = next as Atom;
          },
        });
      } else {
        if (!readonly)
          this.fail(
            proxy
              ? "vector<bool> dùng proxy; không thể gắn bool& hoặc auto&."
              : "Tham chiếu không const cần lvalue cùng kiểu.",
            pos,
          );
        cell.value = this.cast(value, type);
      }
    } else cell.value = this.cast(value, type);
    if (value.iterator) cell.iterator = { ...value.iterator };
    if (containerKind(type) === "vector")
      cell.capacity = (cell.value as Atom[]).length;
    return cell;
  }
  private sequence(cell: Cell): Atom[] {
    if (Array.isArray(cell.value)) return cell.value;
    if (typeof cell.value === "string" && cell.type === "string") {
      if ([...cell.value].some((char) => char.charCodeAt(0) > 127))
        this.fail(
          "Truy cập chỉ số/size/iterator string hiện chỉ hỗ trợ ASCII; vẫn có thể xuất chuỗi Unicode.",
        );
      return cell.value.split("");
    }
    return this.fail("Cần mảng, vector hoặc string.");
  }
  private validIterator(iterator: Iterator) {
    this.validate({
      cell: iterator.cell,
      index: iterator.index,
      revision: iterator.revision,
      locked: iterator.locked,
    });
    if (
      iterator.index < 0 ||
      iterator.index > this.sequence(iterator.cell).length
    )
      this.fail("Iterator vượt khỏi phạm vi [begin, end].");
    return iterator;
  }
  private iter(cell: Cell, index: number, locked = false): RV {
    return {
      type: "iterator",
      value: null,
      iterator: { cell, index, locked, revision: cell.revision ?? 0 },
    };
  }
  private asIterator(value: RV): Iterator {
    if (value.iterator) return this.validIterator(value.iterator);
    if (value.ref && value.ref.cell.sequence) {
      const r = this.validate(value.ref);
      return this.validIterator({
        cell: r.cell,
        index: 0,
        revision: r.cell.revision ?? 0,
        locked: r.locked,
      });
    }
    return this.fail("Cần iterator begin()/end() hoặc mảng một chiều.");
  }
  private iteratorBinary(op: string, a: RV, b: RV): RV {
    const ai = !!a.iterator || !!a.ref?.cell.sequence,
      bi = !!b.iterator || !!b.ref?.cell.sequence;
    if (ai && bi) {
      const x = this.asIterator(a),
        y = this.asIterator(b);
      if (x.cell !== y.cell)
        this.fail("Hai iterator phải thuộc cùng một container.");
      const d = x.index - y.index;
      if (op === "-") return { type: "long long", value: BigInt(d) };
      if (["==", "!=", "<", ">", "<=", ">="].includes(op))
        return {
          type: "bool",
          value:
            op === "=="
              ? d === 0
              : op === "!="
                ? d !== 0
                : op === "<"
                  ? d < 0
                  : op === ">"
                    ? d > 0
                    : op === "<="
                      ? d <= 0
                      : d >= 0,
        };
    }
    if (
      (ai && !bi && (op === "+" || op === "-")) ||
      (!ai && bi && op === "+")
    ) {
      const iterator = this.asIterator(ai ? a : b),
        n = this.numeric(ai ? b : a);
      if (!Number.isInteger(n)) this.fail("Độ dời iterator phải là số nguyên.");
      const next = {
        ...iterator,
        index: iterator.index + (op === "-" ? -n : n),
      };
      this.validIterator(next);
      return {
        ...this.iter(next.cell, next.index, !!next.locked),
        iterator: next,
      };
    }
    return this.fail("Phép toán iterator chưa được hỗ trợ.");
  }
  private countArgument(value: RV) {
    const count = this.numeric(value);
    if (!Number.isInteger(count) || count < 0 || count > LIMITS.array)
      this.fail("Kích thước container phải là số nguyên từ 0 đến 256.");
    return count;
  }
  private construct(type: DataType, args: RV[], pos: Position): RV {
    const kind = containerKind(type);
    if (!kind) {
      if (args.length !== 1)
        this.fail("Chuyển kiểu bằng ngoặc cần đúng một đối số.", pos);
      return { type, value: this.cast(args[0], type) };
    }
    if (kind !== "vector") {
      if (args.length)
        this.fail(
          "stack, queue và priority_queue hiện hỗ trợ khởi tạo rỗng.",
          pos,
        );
      return { type, value: [] };
    }
    if (args.length === 0) return { type, value: [] };
    if (args.length === 1 && args[0].type === type)
      return { type, value: this.cast(args[0], type) };
    if (args[0].iterator || (args[0].ref?.cell.sequence && args.length === 2)) {
      if (args.length !== 2)
        this.fail("Khởi tạo vector từ khoảng cần 2 iterator.", pos);
      const range = this.range(args[0], args[1]);
      const values = this.sequence(range.cell).slice(range.first, range.last);
      return {
        type,
        value: values.map(
          (v) =>
            this.cast(
              { type: range.element, value: v },
              elementType(type),
            ) as Atom,
        ),
      };
    }
    if (args.length > 2)
      this.fail(
        "vector hỗ trợ vector(n), vector(n, value), bản sao hoặc khoảng iterator.",
        pos,
      );
    const n = this.countArgument(args[0]),
      value = this.cast(
        args[1] ?? this.zero(elementType(type)),
        elementType(type),
      ) as Atom;
    return { type, value: Array<Atom>(n).fill(value) };
  }
  private grow(cell: Cell, n: number, invalidFrom: number) {
    if (n > 256) this.fail("Kích thước container vượt giới hạn 256 phần tử.");
    const reallocate = n > (cell.capacity ?? 0);
    if (reallocate)
      cell.capacity = Math.min(256, Math.max(n, (cell.capacity ?? 0) * 2, 1));
    this.invalidate(cell, reallocate ? 0 : invalidFrom);
  }
  private method(e: Extract<Expr, { kind: "method" }>): RV {
    const target = this.eval(e.target),
      spec = methodSpec(target.type, e.name);
    if (!spec) this.fail(`Kiểu ${target.type} chưa hỗ trợ .${e.name}().`, e);
    if (e.args.length < spec.min || e.args.length > spec.max)
      this.fail(
        `.${e.name}() cần ${spec.min === spec.max ? spec.min : `${spec.min}–${spec.max}`} đối số.`,
        e,
      );
    if (!target.ref)
      this.fail(
        "Phương thức hiện cần một biến container hoặc string có tên.",
        e,
      );
    const base = this.validate(target.ref);
    if (base.index !== undefined)
      this.fail("Kiểu phần tử này không có phương thức.", e);
    if (spec.mutates) this.mutable(base);
    const cell = base.cell,
      values = this.sequence(cell),
      kind = containerKind(cell.type),
      element = cell.type === "string" ? "char" : elementType(cell.type),
      args = e.args.map((a) => this.eval(a)),
      oldSize = values.length;
    if (e.name === "size" || e.name === "length" || e.name === "capacity")
      return {
        type: "size_t",
        value: BigInt(
          e.name === "capacity"
            ? (cell.capacity ?? values.length)
            : values.length,
        ),
      };
    if (e.name === "empty") return { type: "bool", value: values.length === 0 };
    if (e.name === "begin" || e.name === "end")
      return this.iter(
        cell,
        e.name === "begin" ? 0 : values.length,
        !!base.locked,
      );
    if (["front", "back", "top", "at"].includes(e.name)) {
      if (!values.length)
        this.fail(`Không thể gọi .${e.name}() trên container rỗng.`, e);
      const index =
        e.name === "at"
          ? this.numeric(args[0])
          : e.name === "front" || kind === "priority_queue"
            ? 0
            : values.length - 1;
      if (!Number.isInteger(index) || index < 0 || index >= values.length)
        this.fail("Chỉ số .at() nằm ngoài container.", e);
      return this.read({
        cell,
        index,
        revision: cell.revision ?? 0,
        locked: base.locked || kind === "priority_queue",
      });
    }
    if (e.name === "substr") {
      const start = this.numeric(args[0]),
        length = args[1] ? this.numeric(args[1]) : values.length;
      if (
        !Number.isInteger(start) ||
        start < 0 ||
        start > values.length ||
        !Number.isInteger(length) ||
        length < 0
      )
        this.fail("Tham số substr không hợp lệ.", e);
      return {
        type: "string",
        value: String(cell.value).slice(start, start + length),
      };
    }
    let result: RV = { type: "void", value: null },
      explanation = "";
    if (e.name === "push_back" || e.name === "push") {
      if (values.length >= (cell.type === "string" ? 2048 : 256))
        this.fail(
          cell.type === "string"
            ? "Chuỗi vượt giới hạn 2.048 ký tự."
            : "Container vượt giới hạn 256 phần tử.",
          e,
        );
      const value = this.cast(args[0], element) as Atom;
      if (kind === "vector") this.grow(cell, values.length + 1, values.length);
      else this.invalidate(cell, 0);
      values.push(value);
      if (kind === "priority_queue")
        this.heapifyUp(values, values.length - 1, element);
      explanation = `Thêm ${this.show(value)} vào ${cell.name}; size từ ${oldSize} thành ${values.length}.`;
    } else if (e.name === "pop_back" || e.name === "pop") {
      if (!values.length) this.fail("Không thể pop container rỗng.", e);
      let removed: Atom;
      if (kind === "queue") removed = values.shift()!;
      else if (kind === "priority_queue") {
        removed = values[0];
        const last = values.pop()!;
        if (values.length) {
          values[0] = last;
          this.heapifyDown(values, 0, element);
        }
      } else removed = values.pop()!;
      this.invalidate(cell, kind === "vector" ? values.length : 0);
      explanation = `Lấy bỏ ${this.show(removed)} khỏi ${cell.name}; còn ${values.length} phần tử.`;
    } else if (e.name === "clear") {
      values.length = 0;
      this.invalidate(cell, 0);
      explanation = `Xóa toàn bộ phần tử của ${cell.name}.`;
    } else if (e.name === "reserve") {
      const n = this.countArgument(args[0]);
      if (n > (cell.capacity ?? 0)) {
        cell.capacity = n;
        this.invalidate(cell, 0);
      }
      explanation = `Dự trữ capacity mô phỏng của ${cell.name}: ${cell.capacity ?? 0}; size không đổi.`;
    } else if (e.name === "resize") {
      const n = this.countArgument(args[0]),
        value = this.cast(args[1] ?? this.zero(element), element) as Atom;
      if (n > values.length) {
        this.grow(cell, n, values.length);
        while (values.length < n) values.push(value);
      } else if (n < values.length) {
        values.length = n;
        this.invalidate(cell, n);
      }
      explanation = `Đổi size ${cell.name} từ ${oldSize} thành ${n}.`;
    } else if (e.name === "assign") {
      let assigned: Atom[];
      if (args[0].iterator || args[0].ref?.cell.sequence) {
        const r = this.range(args[0], args[1]);
        assigned = this.sequence(r.cell)
          .slice(r.first, r.last)
          .map(
            (v) => this.cast({ type: r.element, value: v }, element) as Atom,
          );
      } else
        assigned = Array<Atom>(this.countArgument(args[0])).fill(
          this.cast(args[1], element) as Atom,
        );
      if (assigned.length > 256)
        this.fail("Container vượt giới hạn 256 phần tử.", e);
      values.splice(0, values.length, ...assigned);
      cell.capacity = Math.max(cell.capacity ?? 0, values.length);
      this.invalidate(cell, 0);
      explanation = `Gán lại ${cell.name} = ${this.show(values)}.`;
    } else if (e.name === "insert") {
      const at = this.asIterator(args[0]);
      if (at.cell !== cell)
        this.fail("Iterator insert phải thuộc vector đích.", e);
      if (values.length >= 256)
        this.fail("Container vượt giới hạn 256 phần tử.", e);
      const value = this.cast(args[1], element) as Atom;
      const index = at.index;
      this.grow(cell, values.length + 1, index);
      values.splice(index, 0, value);
      result = this.iter(cell, index, !!base.locked);
      explanation = `Chèn ${this.show(value)} tại ${cell.name}[${index}].`;
    } else if (e.name === "erase") {
      const at = this.asIterator(args[0]),
        end = args[1]
          ? this.asIterator(args[1])
          : { ...at, index: at.index + 1 };
      if (
        at.cell !== cell ||
        end.cell !== cell ||
        end.index < at.index ||
        end.index > values.length
      )
        this.fail("Khoảng erase không hợp lệ.", e);
      const removed = values.splice(at.index, end.index - at.index);
      if (removed.length) this.invalidate(cell, at.index);
      result = this.iter(cell, at.index, !!base.locked);
      explanation = `Xóa ${removed.length} phần tử từ vị trí ${at.index} trong ${cell.name}.`;
    }
    if (cell.type === "string") {
      cell.value = values.join("");
      if (String(cell.value).length > 2048)
        this.fail("Chuỗi vượt giới hạn 2.048 ký tự.", e);
    }
    this.budget();
    for (let i = 0; i < values.length; i++)
      this.accesses.push({ name: cell.name, index: i, mode: "write" });
    this.emit(e, `library-${e.name}`, explanation);
    return result;
  }
  private compare(a: RV, b: RV): number {
    if (a.type === "string" && b.type === "string") {
      const x = new TextEncoder().encode(String(a.value)),
        y = new TextEncoder().encode(String(b.value));
      for (let i = 0; i < Math.min(x.length, y.length); i++)
        if (x[i] !== y[i]) return x[i] - y[i];
      return x.length - y.length;
    }
    return this.binary("==", a, b).value
      ? 0
      : this.binary("<", a, b).value
        ? -1
        : 1;
  }
  private heapifyUp(values: Atom[], index: number, type: DataType) {
    while (index > 0) {
      this.guard(this.current);
      const parent = Math.floor((index - 1) / 2);
      if (
        this.compare(
          { type, value: values[parent] },
          { type, value: values[index] },
        ) >= 0
      )
        break;
      [values[parent], values[index]] = [values[index], values[parent]];
      index = parent;
    }
  }
  private heapifyDown(values: Atom[], index: number, type: DataType) {
    while (index * 2 + 1 < values.length) {
      this.guard(this.current);
      let child = index * 2 + 1;
      if (
        child + 1 < values.length &&
        this.compare(
          { type, value: values[child + 1] },
          { type, value: values[child] },
        ) > 0
      )
        child++;
      if (
        this.compare(
          { type, value: values[index] },
          { type, value: values[child] },
        ) >= 0
      )
        break;
      [values[index], values[child]] = [values[child], values[index]];
      index = child;
    }
  }
  private range(a: RV, b: RV) {
    const first = this.asIterator(a),
      last = this.asIterator(b);
    if (first.cell !== last.cell || first.index > last.index)
      this.fail("Khoảng [first, last) phải cùng container và đúng thứ tự.");
    return {
      cell: first.cell,
      first: first.index,
      last: last.index,
      locked: first.locked || last.locked,
      element:
        first.cell.type === "string" ? "char" : elementType(first.cell.type),
    };
  }
  private comparator(compare: RV | undefined, a: RV, b: RV): number {
    this.guard(this.current);
    if (!compare) return this.compare(a, b);
    if (compare.type === "comparator") {
      const name = String(compare.value),
        type = name.match(/<(.*)>/)?.[1] as DataType | undefined;
      const av = type ? { type, value: this.cast(a, type) } : a,
        bv = type ? { type, value: this.cast(b, type) } : b;
      return this.compare(av, bv) * (name.startsWith("greater") ? -1 : 1);
    }
    if (compare.type === "function") {
      const name = String(compare.value);
      if (this.truth(this.call(name, [a, b], this.current))) return -1;
      if (this.truth(this.call(name, [b, a], this.current))) return 1;
      return 0;
    }
    return this.fail(
      "Comparator cần greater<T>(), less<T>() hoặc tên hàm so sánh đã định nghĩa.",
    );
  }
  private builtin(name: string, args: RV[], pos: Position): RV {
    const arity = (min: number, max = min) => {
      if (args.length < min || args.length > max)
        this.fail(
          `${name} cần ${min === max ? min : `${min}–${max}`} đối số.`,
          pos,
        );
    };
    if (name === "begin" || name === "end") {
      arity(1);
      if (!args[0].ref)
        this.fail("begin/end cần mảng hoặc vector có tên.", pos);
      const r = this.validate(args[0].ref);
      if (containerKind(r.cell.type) && containerKind(r.cell.type) !== "vector")
        this.fail("begin/end không hỗ trợ adapter stack/queue.", pos);
      return this.iter(
        r.cell,
        name === "begin" ? 0 : this.sequence(r.cell).length,
        !!r.locked,
      );
    }
    if (name === "distance") {
      arity(2);
      const a = this.asIterator(args[0]),
        b = this.asIterator(args[1]);
      if (a.cell !== b.cell)
        this.fail("distance cần iterator cùng container.", pos);
      return { type: "long long", value: BigInt(b.index - a.index) };
    }
    if (["min", "max", "abs", "gcd", "lcm", "sqrt", "pow"].includes(name)) {
      arity(name === "abs" || name === "sqrt" ? 1 : 2);
      if (name === "min" || name === "max") {
        if (args[0].type !== args[1].type)
          this.fail("min/max cần hai giá trị cùng kiểu.", pos);
        const cmp = this.compare(args[0], args[1]);
        return {
          ...(name === "min"
            ? cmp <= 0
              ? args[0]
              : args[1]
            : cmp >= 0
              ? args[0]
              : args[1]),
          ref: undefined,
        };
      }
      if (name === "sqrt" || name === "pow") {
        const value =
          name === "sqrt"
            ? Math.sqrt(this.numeric(args[0]))
            : Math.pow(this.numeric(args[0]), this.numeric(args[1]));
        return {
          type: "double",
          value: this.cast({ type: "double", value }, "double"),
        };
      }
      if (name === "abs") {
        if (args[0].type === "size_t")
          this.fail(
            "abs(size_t) không được hỗ trợ; hãy dùng kiểu số có dấu.",
            pos,
          );
        const v = args[0];
        if (v.type === "long long")
          return {
            type: v.type,
            value: this.cast(
              {
                ...v,
                value:
                  (v.value as bigint) < 0n ? -(v.value as bigint) : v.value,
              },
              v.type,
            ),
          };
        const type = v.type === "float" || v.type === "double" ? v.type : "int";
        return {
          type,
          value: this.cast({ type, value: Math.abs(this.numeric(v)) }, type),
        };
      }
      if (
        args.some(
          (a) => !["int", "long long", "size_t", "char"].includes(a.type),
        )
      )
        this.fail("gcd/lcm cần số nguyên.", pos);
      const type = args.some((a) => a.type === "size_t")
        ? "size_t"
        : args.some((a) => a.type === "long long")
          ? "long long"
          : "int";
      const castType = type === "int" ? "long long" : type;
      const x = this.cast(args[0], castType) as bigint,
        y = this.cast(args[1], castType) as bigint;
      let a = x < 0n ? -x : x,
        b = y < 0n ? -y : y;
      while (b) {
        this.guard(pos);
        [a, b] = [b, a % b];
      }
      let result = name === "gcd" ? a : x === 0n || y === 0n ? 0n : (x / a) * y;
      if (result < 0n) result = -result;
      return {
        type,
        value: this.cast({ type: "long long", value: result }, type),
      };
    }
    if (
      [
        "sort",
        "stable_sort",
        "lower_bound",
        "upper_bound",
        "binary_search",
      ].includes(name)
    )
      arity(
        name.includes("bound") || name === "binary_search" ? 3 : 2,
        name.includes("bound") || name === "binary_search" ? 4 : 3,
      );
    else if (
      ["fill", "count", "find", "accumulate", "iota", "remove"].includes(name)
    )
      arity(3);
    else if (name === "rotate") arity(3);
    else arity(2);
    const r =
        name === "rotate"
          ? this.range(args[0], args[2])
          : this.range(args[0], args[1]),
      values = this.sequence(r.cell),
      type = r.element;
    const read = (i: number): RV => {
      this.guard(pos);
      this.accesses.push({ name: r.cell.name, index: i, mode: "read" });
      const value = values[i];
      if (value === null) this.fail("Đọc phần tử chưa được khởi tạo.", pos);
      return { type, value };
    };
    const write = (i: number, v: RV) => {
      this.mutable({ cell: r.cell, index: i, locked: r.locked });
      const value = this.cast(v, type) as Atom;
      values[i] = value;
      this.accesses.push({ name: r.cell.name, index: i, mode: "write" });
      if (r.cell.type === "string") r.cell.value = values.join("");
    };
    const finish = (
      message: string,
      result: RV = { type: "void", value: null },
    ) => {
      this.emit(pos, `algorithm-${name}`, message);
      return result;
    };
    if (name === "sort" || name === "stable_sort") {
      if (r.locked) this.fail("Không thể sắp xếp dữ liệu const.", pos);
      const sorted = values.slice(r.first, r.last);
      if (sorted.some((v) => v === null))
        this.fail("Không thể sort dữ liệu chưa khởi tạo.", pos);
      let comparisons = 0;
      sorted.sort((a, b) => {
        comparisons++;
        return this.comparator(args[2], { type, value: a }, { type, value: b });
      });
      sorted.forEach((v, i) => write(r.first + i, { type, value: v }));
      return finish(
        `${name} sắp xếp ${r.cell.name}[${r.first}..${r.last}) với ${comparisons} lần gọi so sánh; kết quả ${this.show(values)}. Đây là một bước gọi thư viện.`,
      );
    }
    if (name === "reverse") {
      for (let a = r.first, b = r.last - 1; a < b; a++, b--) {
        const av = read(a),
          bv = read(b);
        write(a, bv);
        write(b, av);
        this.emit(pos, "swap", `reverse hoán đổi vị trí ${a} và ${b}.`);
      }
      return finish("Đảo ngược khoảng dữ liệu đã chọn.");
    }
    if (name === "rotate") {
      const middle = this.asIterator(args[1]);
      if (
        middle.cell !== r.cell ||
        middle.index < r.first ||
        middle.index > r.last
      )
        this.fail("Iterator middle của rotate không hợp lệ.", pos);
      const rotated = [
        ...values.slice(middle.index, r.last),
        ...values.slice(r.first, middle.index),
      ];
      rotated.forEach((v, i) => write(r.first + i, { type, value: v }));
      return finish(
        "Xoay khoảng dữ liệu quanh iterator middle.",
        this.iter(r.cell, r.first + r.last - middle.index, !!r.locked),
      );
    }
    if (name === "fill" || name === "iota") {
      let value = args[2];
      for (let i = r.first; i < r.last; i++) {
        write(i, value);
        if (name === "iota" && i + 1 < r.last)
          value = this.binary("+", value, { type: "int", value: 1 });
      }
      return finish(`${name} cập nhật khoảng ${r.first}..${r.last}.`);
    }
    if (name === "accumulate") {
      const resultType = args[2].type;
      let total = args[2];
      for (let i = r.first; i < r.last; i++) {
        total = {
          type: resultType,
          value: this.cast(this.binary("+", total, read(i)), resultType),
        };
        this.emit(
          pos,
          "algorithm-accumulate",
          `Cộng ${r.cell.name}[${i}]; tổng hiện tại = ${this.show(total.value)}.`,
        );
      }
      return total;
    }
    if (name === "count" || name === "find") {
      let count = 0;
      for (let i = r.first; i < r.last; i++) {
        if (this.compare(read(i), args[2]) === 0) {
          count++;
          if (name === "find")
            return finish(
              `Tìm thấy ở vị trí ${i}.`,
              this.iter(r.cell, i, !!r.locked),
            );
        }
      }
      return finish(
        name === "find"
          ? "Không tìm thấy phần tử."
          : `Có ${count} phần tử phù hợp.`,
        name === "find"
          ? this.iter(r.cell, r.last, !!r.locked)
          : { type: "long long", value: BigInt(count) },
      );
    }
    if (name === "min_element" || name === "max_element") {
      let best = r.first;
      for (let i = r.first + 1; i < r.last; i++) {
        const cmp = this.compare(read(i), read(best));
        if (name === "min_element" ? cmp < 0 : cmp > 0) best = i;
      }
      return finish(
        `Vị trí ${name}: ${best}.`,
        this.iter(r.cell, best, !!r.locked),
      );
    }
    if (name === "is_sorted") {
      let sorted = true;
      for (let i = r.first + 1; i < r.last; i++)
        if (this.compare(read(i - 1), read(i)) > 0) {
          sorted = false;
          break;
        }
      return finish(
        `Khoảng dữ liệu ${sorted ? "đã" : "chưa"} được sắp xếp tăng dần.`,
        { type: "bool", value: sorted },
      );
    }
    if (name === "unique" || name === "remove") {
      let end = r.first;
      for (let i = r.first; i < r.last; i++) {
        const value = read(i),
          keep =
            name === "remove"
              ? this.compare(value, args[2]) !== 0
              : end === r.first ||
                this.compare(value, { type, value: values[end - 1] }) !== 0;
        if (keep) {
          write(end++, value);
        }
      }
      return finish(
        `${name} dồn phần tử, trả về logical end = ${end}; size chưa đổi. Dùng erase để xóa phần đuôi.`,
        this.iter(r.cell, end, !!r.locked),
      );
    }
    let left = r.first,
      right = r.last;
    const compare = args[3];
    while (left < right) {
      const mid = Math.floor((left + right) / 2),
        cmp = this.comparator(compare, read(mid), args[2]);
      if (name === "upper_bound" ? cmp <= 0 : cmp < 0) left = mid + 1;
      else right = mid;
      this.emit(
        pos,
        `algorithm-${name}`,
        `${name}: so sánh vị trí ${mid}; khoảng còn lại [${left}, ${right}). Yêu cầu dữ liệu đã sắp xếp theo cùng comparator.`,
      );
    }
    if (name === "binary_search")
      return finish(
        `binary_search: ${left < r.last && this.comparator(compare, read(left), args[2]) === 0 ? "tìm thấy" : "không tìm thấy"}.`,
        {
          type: "bool",
          value:
            left < r.last &&
            this.comparator(compare, read(left), args[2]) === 0,
        },
      );
    return this.iter(r.cell, left, !!r.locked);
  }
}
export const cppAdapter: LanguageAdapter = {
  id: "cpp",
  name: "C++ · tập con giáo dục",
  execute: (code, input) => new Runtime().execute(code, input),
};
export const limits = LIMITS;
