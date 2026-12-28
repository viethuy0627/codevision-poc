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
interface Cell {
  id: string;
  name: string;
  type: DataType;
  value: Scalar | Scalar[];
}
interface RV {
  value: Scalar;
  type: DataType;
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
      type: c.type + (Array.isArray(c.value) ? `[${c.value.length}]` : ""),
      value: Array.isArray(c.value) ? [...c.value] : c.value,
      scope:
        this.contexts.find((ctx) =>
          ctx.scopes.some((s) => [...s.values()].includes(c)),
        )?.name ?? "global",
      address: `0x${(4096 + Number(c.id) * 16).toString(16).toUpperCase()}`,
    }));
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
          JSON.stringify(v.value),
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
    for (const scope of [...this.ctx().scopes].reverse()) {
      const c = scope.get(name);
      if (c) return c;
    }
    const global = this.globals.get(name);
    if (global) return global;
    return this.fail(`Biến “${name}” chưa được khai báo.`);
  }
  private cast(value: RV, type: DataType): Scalar {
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
    if (r.value === null || r.type === "void" || r.type === "string")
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
      if (Array.isArray(cell.value)) this.fail("Cần chỉ số phần tử mảng.", e);
      return { cell };
    }
    if (e.kind === "index" && e.target.kind === "name") {
      const cell = this.lookup(e.target.name),
        index = this.numeric(this.eval(e.index));
      if (!Array.isArray(cell.value))
        this.fail("Chỉ hỗ trợ truy cập chỉ số của mảng một chiều.", e);
      if (!Number.isInteger(index) || index < 0 || index >= cell.value.length)
        this.fail(
          `Chỉ số ${index} nằm ngoài mảng ${cell.name}[0..${cell.value.length - 1}].`,
          e,
        );
      return { cell, index };
    }
    return this.fail("Vế trái phải là biến hoặc phần tử mảng.", e);
  }
  private read(ref: Ref): RV {
    const value =
      ref.index === undefined
        ? ref.cell.value
        : (ref.cell.value as Scalar[])[ref.index];
    if (Array.isArray(value))
      this.fail("Không thể dùng toàn bộ mảng như giá trị đơn.");
    if (value === null)
      this.fail(`Đọc biến “${ref.cell.name}” chưa được khởi tạo.`);
    if (ref.index !== undefined)
      this.accesses.push({
        name: ref.cell.name,
        index: ref.index,
        mode: "read",
      });
    return { value, type: ref.cell.type };
  }
  private write(ref: Ref, value: RV) {
    const v = this.cast(value, ref.cell.type);
    if (ref.index === undefined) ref.cell.value = v;
    else {
      (ref.cell.value as Scalar[])[ref.index] = v;
      this.accesses.push({
        name: ref.cell.name,
        index: ref.index,
        mode: "write",
      });
    }
    return { value: v, type: ref.cell.type };
  }
  private binary(op: string, a: RV, b: RV): RV {
    if (a.type === "string" || b.type === "string") {
      if (a.type !== b.type)
        this.fail("Không hỗ trợ phép toán giữa string và kiểu khác.");
      if (op === "+") {
        const value = String(a.value) + String(b.value);
        if (value.length > 2048) this.fail("Chuỗi vượt giới hạn 2.048 ký tự.");
        return { type: "string", value };
      }
      if (["==", "!=", "<", ">", "<=", ">="].includes(op)) {
        const x = String(a.value),
          y = String(b.value);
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
      }
      this.fail("Phép toán string chưa được hỗ trợ.");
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
        return { value: e.value, type: e.type };
      case "name":
        if (e.name === "endl") return { value: "\n", type: "string" };
        return this.read(this.ref(e));
      case "index":
        return this.read(this.ref(e));
      case "unary": {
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
        if (e.name === "swap") {
          if (e.args.length !== 2) this.fail("swap cần hai đối số.", e);
          const a = this.ref(e.args[0]),
            b = this.ref(e.args[1]);
          if (a.cell.type !== b.cell.type)
            this.fail("swap cần hai giá trị cùng kiểu.", e);
          const av = this.read(a),
            bv = this.read(b);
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
    }
  }
  private show(value: Scalar | Scalar[]) {
    return Array.isArray(value)
      ? `[${value.map((v) => (v === null ? "?" : v)).join(", ")}]`
      : value === null
        ? "chưa khởi tạo"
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
    return `${e.name}(${e.args.map((a) => this.label(a)).join(", ")})`;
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
    const scope = this.ctx().scopes.at(-1)!;
    if (scope.has(s.name))
      this.fail(`Biến “${s.name}” đã có trong phạm vi này.`, s);
    if (
      this.functions.some((f) => f.name === s.name) ||
      ["swap", "endl", "main"].includes(s.name)
    )
      this.fail("Tên biến trùng tên hàm hoặc tên dành riêng.", s);
    let value: Scalar | Scalar[] = null;
    if (s.size) {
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
      value = Array.from({ length: size }, (_, i) =>
        s.items
          ? this.cast(s.items[i] ? this.eval(s.items[i]) : zero, s.type)
          : this.ctx().id === 0
            ? this.cast(zero, s.type)
            : null,
      );
    } else if (s.init) value = this.cast(this.eval(s.init), s.type);
    else if (this.ctx().id === 0 || s.type === "string")
      value = this.cast(
        s.type === "string"
          ? { type: "string", value: "" }
          : { type: "int", value: 0 },
        s.type,
      );
    const cell: Cell = {
      id: String(++this.serial),
      name: s.name,
      type: s.type,
      value,
    };
    scope.set(s.name, cell);
    if (
      this.cells().reduce(
        (sum, c) => sum + (Array.isArray(c.value) ? c.value.length : 1),
        0,
      ) > LIMITS.cells
    )
      this.fail("Vượt giới hạn 2.000 ô dữ liệu.", s);
    this.emit(
      s,
      "declare",
      `Khai báo ${s.name} kiểu ${s.type}${Array.isArray(value) ? `[${value.length}]` : ""}, giá trị ${this.show(value)}.`,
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
            if (v.type === "void") this.fail("Không thể xuất void.", e);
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
          const type = ref.cell.type;
          let value: Scalar = token;
          if (type === "char") {
            value = token[0];
            if (token.length > 1) {
              this.inputIndex--;
              this.input[this.inputIndex] = token.slice(1);
            }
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
      scope.set(p.name, {
        id: String(++this.serial),
        name: p.name,
        type: p.type,
        value: this.cast(args[i], p.type),
      });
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
}
export const cppAdapter: LanguageAdapter = {
  id: "cpp",
  name: "C++ · tập con giáo dục",
  execute: (code, input) => new Runtime().execute(code, input),
};
export const limits = LIMITS;
