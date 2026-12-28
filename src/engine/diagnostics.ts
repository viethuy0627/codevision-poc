import { Parser } from "./parser";
import { tokenize, type Token } from "./lexer";
import {
  CodeError,
  type DataType,
  type Expr,
  type FunctionNode,
  type Position,
  type Stmt,
} from "./types";

export interface SourceDiagnostic extends Position {
  from: number;
  to: number;
  severity: "error" | "warning";
  message: string;
}
interface SymbolInfo {
  type: DataType;
  array?: boolean;
  size?: number;
}
const unsupported = new Set([
  "vector",
  "struct",
  "class",
  "const",
  "unsigned",
  "long",
  "short",
  "auto",
  "new",
  "delete",
  "switch",
  "do",
  "typedef",
  "enum",
  "namespace",
  "template",
  "try",
  "throw",
]);

/** Static analysis only: never evaluates user expressions, reads stdin or executes loops. */
export function analyzeSource(source: string): SourceDiagnostic[] {
  if (!source.trim()) return [];
  const starts = [0];
  for (let i = 0; i < source.length; i++)
    if (source[i] === "\n") starts.push(i + 1);
  const offset = (p: Position) =>
    Math.min(
      source.length,
      (starts[p.line - 1] ?? source.length) + p.column - 1,
    );
  const position = (from: number): Position => {
    let line = 0;
    while (line + 1 < starts.length && starts[line + 1] <= from) line++;
    return { line: line + 1, column: from - starts[line] + 1 };
  };
  const issues: SourceDiagnostic[] = [];
  let tokens: Token[] = [];
  function report(
    p: Position,
    message: string,
    severity: "error" | "warning" = "error",
    name?: string,
  ) {
    if (issues.length >= 100) return;
    let from = offset(p);
    if (name) {
      const token = tokens.find((t) => offset(t) >= from && t.text === name);
      if (token) from = offset(token);
    }
    let to = from;
    if (/[A-Za-z_0-9]/.test(source[from] ?? "")) {
      while (to < source.length && /[A-Za-z_0-9]/.test(source[to])) to++;
    } else to = Math.min(source.length, from + 1);
    if (from === source.length && from > 0) {
      from--;
      to = source.length;
    }
    if (!issues.some((d) => d.from === from && d.message === message))
      issues.push({ ...position(from), from, to, severity, message });
  }
  let program;
  try {
    tokens = tokenize(source);
    program = new Parser(source).parse();
  } catch (error) {
    if (!(error instanceof CodeError)) {
      report(
        { line: 1, column: 1 },
        "Chưa thể phân tích đoạn code này.",
        "warning",
      );
      return issues;
    }
    const at = offset(error),
      token = tokens.find((t) => offset(t) >= at),
      previous = tokens
        .filter((t) => t.kind !== "eof" && offset(t) < at)
        .at(-1);
    const feature =
      unsupported.has(token?.text ?? "") ||
      source[at] === "&" ||
      (source[at] === "*" &&
        ["int", "double", "float", "char", "bool"].includes(
          previous?.text ?? "",
        )) ||
      /Mảng nhiều chiều|prototype|overload|Escape chưa|#include|Ký hiệu|chỉ hỗ trợ|MVP chỉ hỗ trợ/i.test(
        error.message,
      );
    if (error.message.startsWith("Cần “;”") && previous) {
      const end = offset(previous) + Math.max(1, previous.text.length);
      report(
        position(Math.min(source.length - 1, end - 1)),
        "Thiếu dấu ; ở cuối câu lệnh.",
      );
    } else report(error, error.message, feature ? "warning" : "error");
    return issues;
  }
  const globals = new Map<string, SymbolInfo>(),
    functions = new Map(program.functions.map((f) => [f.name, f]));
  let scopes: Map<string, SymbolInfo>[] = [globals],
    current: FunctionNode | undefined,
    loopDepth = 0;
  const find = (name: string) => {
    for (const scope of [...scopes].reverse()) {
      const symbol = scope.get(name);
      if (symbol) return symbol;
    }
    return undefined;
  };
  const compatible = (
    target: DataType,
    value: SymbolInfo | undefined,
    p: Position,
  ) => {
    if (!value) return;
    if (value.array) {
      report(p, "Không thể dùng toàn bộ mảng như một giá trị đơn.");
      return;
    }
    if (value.type === "void")
      report(p, "Không thể dùng giá trị trả về của hàm void ở đây.");
    else if ((target === "string") !== (value.type === "string"))
      report(p, `Không thể gán giá trị ${value.type} cho kiểu ${target}.`);
  };
  function lvalue(e: Expr) {
    if (e.kind !== "name" && e.kind !== "index")
      report(e, "Vế trái phải là biến hoặc phần tử mảng có thể gán.");
  }
  function expression(e: Expr): SymbolInfo | undefined {
    switch (e.kind) {
      case "literal":
        return { type: e.type };
      case "name": {
        if (e.name === "endl") return { type: "string" };
        const symbol = find(e.name);
        if (!symbol)
          report(e, `Biến “${e.name}” chưa được khai báo.`, "error", e.name);
        return symbol;
      }
      case "index": {
        const target = expression(e.target),
          index = expression(e.index);
        if (target && !target.array)
          report(e, `Chỉ có thể dùng [] với mảng một chiều trong MVP.`);
        if (
          index &&
          (index.array ||
            ["string", "double", "float", "void"].includes(index.type))
        )
          report(e.index, "Chỉ số mảng phải có kiểu số nguyên.");
        if (
          target?.size !== undefined &&
          e.index.kind === "literal" &&
          typeof e.index.value === "number" &&
          (e.index.value < 0 || e.index.value >= target.size)
        )
          report(
            e.index,
            `Chỉ số ${e.index.value} nằm ngoài mảng có ${target.size} phần tử.`,
            "warning",
          );
        return target ? { type: target.type } : undefined;
      }
      case "unary": {
        const value = expression(e.expr);
        if (e.op === "++" || e.op === "--") lvalue(e.expr);
        if (value && (value.array || ["string", "void"].includes(value.type)))
          report(e, "Toán tử này cần giá trị số, char hoặc bool.");
        return value ? { type: e.op === "!" ? "bool" : value.type } : undefined;
      }
      case "binary": {
        const left = expression(e.left),
          right = expression(e.right),
          assign = ["=", "+=", "-=", "*=", "/=", "%="].includes(e.op);
        if (assign) {
          lvalue(e.left);
          if (left) compatible(left.type, right, e.right);
          if (left?.array)
            report(e.left, "Không thể gán trực tiếp toàn bộ mảng.");
          return left;
        }
        if (left && right) {
          if (left.array || right.array)
            report(e, "Phép toán cần phần tử mảng, không nhận toàn bộ mảng.");
          else if (left.type === "void" || right.type === "void")
            report(e, "Không thể dùng void trong biểu thức.");
          else if (left.type === "string" || right.type === "string") {
            if (
              left.type !== right.type ||
              !["+", "==", "!=", "<", ">", "<=", ">="].includes(e.op)
            )
              report(e, "Phép toán string này chưa được hỗ trợ trong MVP.");
          } else if (
            e.op === "%" &&
            (["float", "double"].includes(left.type) ||
              ["float", "double"].includes(right.type))
          )
            report(e, "Phép % chỉ áp dụng cho số nguyên.");
        }
        if (["==", "!=", "<", ">", "<=", ">=", "&&", "||"].includes(e.op))
          return { type: "bool" };
        return left && right
          ? {
              type:
                left.type === "string"
                  ? "string"
                  : left.type === "double" || right.type === "double"
                    ? "double"
                    : left.type === "float" || right.type === "float"
                      ? "float"
                      : "int",
            }
          : undefined;
      }
      case "call": {
        const args = e.args.map(expression);
        if (find(e.name)) {
          report(e, `“${e.name}” là biến, không phải hàm.`, "error", e.name);
          return;
        }
        if (e.name === "swap") {
          if (args.length !== 2)
            report(e, "swap cần đúng 2 đối số.", "error", e.name);
          e.args.forEach(lvalue);
          if (
            args[0] &&
            args[1] &&
            (args[0].array || args[1].array || args[0].type !== args[1].type)
          )
            report(e, "swap cần hai biến hoặc phần tử mảng cùng kiểu.");
          return { type: "void" };
        }
        const fn = functions.get(e.name);
        if (!fn) {
          report(
            e,
            `Hàm “${e.name}” chưa được định nghĩa hoặc tên hàm bị viết sai.`,
            "error",
            e.name,
          );
          return;
        }
        if (args.length !== fn.params.length)
          report(
            e,
            `Hàm ${e.name} cần ${fn.params.length} đối số, hiện có ${args.length}.`,
            "error",
            e.name,
          );
        args.forEach((a, i) => {
          if (fn.params[i]) compatible(fn.params[i].type, a, e.args[i]);
        });
        return { type: fn.type };
      }
    }
  }
  const scoped = (body: Stmt) => {
    scopes.push(new Map());
    statement(body);
    scopes.pop();
  };
  function statement(s: Stmt): void {
    switch (s.kind) {
      case "declare": {
        const scope = scopes.at(-1)!;
        if (scope.has(s.name))
          report(
            s,
            `Biến “${s.name}” đã được khai báo trong phạm vi này.`,
            "error",
            s.name,
          );
        if (functions.has(s.name) || ["swap", "endl"].includes(s.name))
          report(
            s,
            `Tên biến “${s.name}” trùng tên hàm hoặc tên dành riêng.`,
            "error",
            s.name,
          );
        if (s.size) expression(s.size);
        if (s.init) compatible(s.type, expression(s.init), s.init);
        s.items?.forEach((item) => compatible(s.type, expression(item), item));
        const size =
          s.size?.kind === "literal" && typeof s.size.value === "number"
            ? s.size.value
            : undefined;
        if (
          size !== undefined &&
          (size < 1 || size > 256 || !Number.isInteger(size))
        )
          report(s.size!, "Kích thước mảng phải là số nguyên từ 1 đến 256.");
        if (size !== undefined && s.items && s.items.length > size)
          report(
            s,
            "Danh sách khởi tạo dài hơn kích thước mảng.",
            "error",
            s.name,
          );
        scope.set(s.name, { type: s.type, array: !!s.size, size });
        return;
      }
      case "block":
        scopes.push(new Map());
        s.body.forEach(statement);
        scopes.pop();
        return;
      case "expr":
        expression(s.expr);
        return;
      case "if":
        expression(s.test);
        scoped(s.then);
        if (s.otherwise) scoped(s.otherwise);
        return;
      case "for":
      case "while": {
        scopes.push(new Map());
        loopDepth++;
        if (s.kind === "for" && s.init) statement(s.init);
        if (s.test) expression(s.test);
        if (s.kind === "for" && s.update) expression(s.update);
        scoped(s.body);
        loopDepth--;
        scopes.pop();
        return;
      }
      case "return": {
        const value = s.expr ? expression(s.expr) : { type: "void" as const };
        if (current) {
          if (current.type === "void") {
            if (s.expr) report(s, "Hàm void không được trả về giá trị.");
          } else compatible(current.type, value, s.expr ?? s);
        }
        return;
      }
      case "break":
      case "continue":
        if (!loopDepth) report(s, `${s.kind} chỉ hợp lệ bên trong vòng lặp.`);
        return;
      case "input":
        s.targets.forEach((e) => {
          lvalue(e);
          const value = expression(e);
          if (value?.array) report(e, "cin cần biến hoặc phần tử mảng cụ thể.");
        });
        return;
      case "output":
        s.values.forEach((e) => {
          const value = expression(e);
          if (value?.type === "void" || value?.array)
            report(
              e,
              "cout cần giá trị đơn, không nhận void hoặc toàn bộ mảng.",
            );
        });
        return;
      case "empty":
        return;
    }
  }
  program.globals.forEach(statement);
  for (const fn of program.functions) {
    current = fn;
    scopes = [globals, new Map()];
    loopDepth = 0;
    for (const p of fn.params) {
      if (scopes[1].has(p.name))
        report(fn, `Tham số “${p.name}” bị trùng tên.`, "error", p.name);
      scopes[1].set(p.name, { type: p.type });
    }
    statement(fn.body);
  }
  return issues.sort((a, b) => a.from - b.from);
}
