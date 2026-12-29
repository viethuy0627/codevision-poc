import { commonType, integralType } from "./common-type";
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
import {
  BUILTINS,
  containerKind,
  elementType,
  methodSpec,
  compound,
  isPair,
  templateArgs,
} from "./library";
export interface SourceDiagnostic extends Position {
  from: number;
  to: number;
  severity: "error" | "warning";
  message: string;
}
interface Info {
  type: DataType;
  array?: boolean;
  size?: number;
  readonly?: boolean;
  element?: DataType;
  fn?: string;
  items?: Info[];
  proxy?: boolean;
  readonlyFirst?: boolean;
}
const unsupported = new Set([
  "struct",
  "class",
  "unsigned",
  "short",
  "new",
  "delete",
  "switch",
  "do",
  "enum",
  "namespace",
  "template",
  "try",
  "throw",
  "map",
  "set",
  "unordered_map",
  "deque",
]);
/** Parse/type-check only. Never executes a loop, user function, I/O or library operation. */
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
  const position = (from: number) => {
    let line = 0;
    while (line + 1 < starts.length && starts[line + 1] <= from) line++;
    return { line: line + 1, column: from - starts[line] + 1 };
  };
  const issues: SourceDiagnostic[] = [];
  let tokens: Token[] = [];
  const report = (
    p: Position,
    message: string,
    severity: "error" | "warning" = "error",
    name?: string,
  ) => {
    if (issues.length >= 100) return;
    let from = offset(p);
    if (name) {
      const token = tokens.find(
        (t) => offset(t) >= from && t.text === name.replace(/^std::/, ""),
      );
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
  };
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
      (/Mảng nhiều chiều|prototype|overload|Escape chưa|Header chưa|Ký hiệu|chỉ hỗ trợ|chưa hỗ trợ|MVP chỉ hỗ trợ/i.test(
        error.message,
      ) &&
        !/^Cú pháp|^Kiểu|^Tên/.test(error.message));
    if (error.message.startsWith("Cần “;”") && previous) {
      let end = offset(previous) + previous.text.length;
      if (previous.kind === "string" || previous.kind === "char") {
        const quote = source[offset(previous)];
        end = offset(previous) + 1;
        while (end < source.length) {
          if (source[end] === "\\") {
            end += 2;
            continue;
          }
          if (source[end++] === quote) break;
        }
      }
      report(
        position(Math.min(source.length - 1, end - 1)),
        "Thiếu dấu ; ở cuối câu lệnh.",
      );
    } else report(error, error.message, feature ? "warning" : "error");
    return issues;
  }
  const globals = new Map<string, Info>(),
    functions = new Map(program.functions.map((f) => [f.name, f]));
  let scopes = [globals],
    current: FunctionNode | undefined,
    loopDepth = 0;
  const find = (name: string) => {
    for (const scope of [...scopes].reverse()) {
      const value = scope.get(name);
      if (value) return value;
    }
  };
  const sequence = (info: Info) =>
    info.array ||
    ["vector", "map", "set"].includes(containerKind(info.type) ?? "") ||
    info.type === "string";
  const element = (info: Info): DataType =>
    info.type === "string" ? "char" : elementType(info.type);
  const compatible = (
    target: DataType,
    value: Info | undefined,
    p: Position,
  ) => {
    if (!value) return;
    if (value.array) {
      report(p, "Không thể dùng toàn bộ mảng như một giá trị đơn.");
      return;
    }
    if (compound(target)) {
      if (value.type === "initializer") {
        if (
          !["vector", "set", "map"].includes(containerKind(target) ?? "") &&
          !isPair(target) &&
          value.items?.length
        )
          report(
            p,
            "stack, queue và priority_queue hiện hỗ trợ khởi tạo rỗng.",
          );
        value.items?.forEach((item, i) =>
          compatible(
            isPair(target)
              ? (templateArgs(target)[i] ?? "void")
              : elementType(target),
            item,
            p,
          ),
        );
        return;
      }
      if (target !== value.type)
        report(p, `Không thể gán ${value.type} cho ${target}.`);
      return;
    }
    if (value.type === "istream" || value.type === "ostream")
      report(
        p,
        "Không thể sao chép/gán luồng cin/cout; dùng trực tiếp trong nhập/xuất hoặc điều kiện.",
      );
    else if (value.type === "void")
      report(p, "Không thể dùng giá trị trả về của hàm void ở đây.");
    else if (["iterator", "function", "comparator"].includes(target)) {
      if (value.type !== target)
        report(p, "Không thể gán giá trị khác kiểu cho iterator/hàm.");
    } else if (
      containerKind(value.type) ||
      value.type === "initializer" ||
      ["iterator", "function", "comparator"].includes(value.type)
    )
      report(p, "Không thể dùng container hoặc iterator như giá trị số.");
    else if ((target === "string") !== (value.type === "string"))
      report(p, `Không thể gán giá trị ${value.type} cho kiểu ${target}.`);
  };
  function lvalue(e: Expr, value?: Info) {
    if (
      e.kind !== "name" &&
      e.kind !== "index" &&
      e.kind !== "member" &&
      !(e.kind === "unary" && e.op === "*") &&
      !(e.kind === "method" && ["front", "back", "top", "at"].includes(e.name))
    )
      report(e, "Vế trái phải là biến hoặc phần tử mảng có thể gán.");
    if (value?.readonly)
      report(e, "Không thể thay đổi biến hoặc phần tử const.");
  }
  const arity = (
    name: string,
    args: unknown[],
    min: number,
    max = min,
    p: Position,
  ) => {
    if (args.length < min || args.length > max)
      report(
        p,
        `${name} cần ${min === max ? min : `${min}–${max}`} đối số, hiện có ${args.length}.`,
      );
  };
  function construct(
    type: DataType,
    args: (Info | undefined)[],
    expressions: Expr[],
    p: Position,
  ): Info {
    const kind = containerKind(type);
    if (isPair(type)) {
      if (
        args.length !== 0 &&
        args.length !== 2 &&
        !(args.length === 1 && args[0]?.type === type)
      )
        report(p, "pair cần 2 đối số hoặc bản sao.");
      args.forEach((v, i) =>
        compatible(templateArgs(type)[i] ?? type, v, expressions[i] ?? p),
      );
      return { type };
    }
    if (!kind) {
      arity(type, args, 1, 1, p);
      compatible(type, args[0], expressions[0] ?? p);
      return { type };
    }
    if (kind !== "vector") {
      arity(type, args, 0, 0, p);
      return { type };
    }
    arity(type, args, 0, 2, p);
    if (args[0]?.type === "iterator" || args[0]?.array) {
      if (args[1]?.type !== "iterator" && !args[1]?.array)
        report(p, "Vector từ khoảng cần hai iterator.");
    } else if (args[0]?.type === type) {
      if (args.length !== 1)
        report(p, "Khởi tạo bản sao vector chỉ cần một đối số.");
    } else {
      if (args[0] && ["string", "void"].includes(args[0].type))
        report(p, "Kích thước vector phải là số nguyên.");
      if (args[1]) compatible(elementType(type), args[1], expressions[1] ?? p);
    }
    return { type };
  }
  function expression(e: Expr): Info | undefined {
    switch (e.kind) {
      case "literal":
        return { type: e.type };
      case "list":
        return {
          type: "initializer",
          items: e.items.map(expression).filter((v): v is Info => !!v),
        };
      case "sequence": {
        let value: Info | undefined;
        for (const item of e.items) value = expression(item);
        return value;
      }
      case "construct":
        return construct(e.type, e.args.map(expression), e.args, e);
      case "name": {
        if (["cin", "std::cin"].includes(e.name)) return { type: "istream" };
        if (["cout", "std::cout"].includes(e.name)) return { type: "ostream" };
        if (e.name === "endl" || e.name === "std::endl")
          return { type: "string" };
        if (["INT_MAX", "INT_MIN", "LLONG_MAX", "LLONG_MIN"].includes(e.name))
          return { type: e.name.startsWith("LL") ? "long long" : "int" };
        const info = find(e.name);
        if (info) return info;
        if (functions.has(e.name)) return { type: "function", fn: e.name };
        report(e, `Biến “${e.name}” chưa được khai báo.`, "error", e.name);
        return;
      }
      case "member": {
        const target = expression(e.target);
        if (!target) return;
        if (!isPair(target.type) || !["first", "second"].includes(e.name)) {
          report(e, "Cần first/second của pair.", "error", e.name);
          return;
        }
        return {
          ...(target.items?.[e.name === "first" ? 0 : 1] ?? {
            type: templateArgs(target.type)[e.name === "first" ? 0 : 1],
          }),
          readonly:
            target.readonly ||
            target.items?.[e.name === "first" ? 0 : 1]?.readonly ||
            (e.name === "first" && target.readonlyFirst),
        };
      }
      case "index": {
        const target = expression(e.target),
          index = expression(e.index);
        if (target && containerKind(target.type) === "map") {
          if (target.readonly) report(e, "Map const cần at(), không dùng [].");
          return {
            type: templateArgs(target.type)[1],
            readonly: target.readonly,
          };
        }
        if (target && containerKind(target.type) === "set")
          report(e, "set không có toán tử [].");
        if (target && !sequence(target))
          report(e, "Chỉ có thể dùng [] với mảng, vector hoặc string.");
        if (
          index &&
          (index.array ||
            containerKind(index.type) ||
            ["string", "double", "float", "void", "iterator"].includes(
              index.type,
            ))
        )
          report(e.index, "Chỉ số mảng phải có kiểu số nguyên.");
        if (
          target?.array &&
          target.size !== undefined &&
          e.index.kind === "literal" &&
          typeof e.index.value === "number" &&
          (e.index.value < 0 || e.index.value >= target.size)
        )
          report(
            e.index,
            `Chỉ số ${e.index.value} nằm ngoài mảng có ${target.size} phần tử.`,
            "warning",
          );
        return target
          ? {
              type: element(target),
              readonly: target.readonly,
              proxy: target.type === "vector<bool>",
            }
          : undefined;
      }
      case "method": {
        const target = expression(e.target),
          args = e.args.map(expression);
        if (!target) return;
        const spec = methodSpec(target.type, e.name);
        if (!spec) {
          report(
            e,
            `${target.type} chưa hỗ trợ .${e.name}().`,
            "error",
            e.name,
          );
          return;
        }
        arity(e.name, args, spec.min, spec.max, e);
        if (spec.mutates && target.readonly)
          report(e, "Không thể thay đổi container const.");
        if (["push", "push_back"].includes(e.name))
          compatible(element(target), args[0], e.args[0] ?? e);
        if (e.name === "insert")
          compatible(
            element(target),
            args[containerKind(target.type) === "vector" ? 1 : 0],
            e.args[containerKind(target.type) === "vector" ? 1 : 0] ?? e,
          );
        if (spec.result === "insert-result")
          return {
            type: "pair<iterator,bool>",
            items: [
              {
                type: "iterator",
                element: element(target),
                readonly: containerKind(target.type) === "set",
                readonlyFirst: containerKind(target.type) === "map",
              },
              { type: "bool" },
            ],
          };
        if (e.name === "resize" && args[1])
          compatible(element(target), args[1], e.args[1]);
        if (e.name === "assign" && args[0]?.type !== "iterator")
          compatible(element(target), args[1], e.args[1] ?? e);
        if (spec.result === "element")
          return {
            type:
              containerKind(target.type) === "map"
                ? templateArgs(target.type)[1]
                : element(target),
            readonly: target.readonly || !spec.writable,
            proxy: target.type === "vector<bool>",
          };
        if (spec.result === "iterator")
          return {
            type: "iterator",
            element: element(target),
            readonly: target.readonly || containerKind(target.type) === "set",
            readonlyFirst: containerKind(target.type) === "map",
          };
        return { type: spec.result };
      }
      case "unary": {
        const value = expression(e.expr);
        if (e.op === "*") {
          if (value?.type !== "iterator" && !value?.array)
            report(e, "Chỉ hỗ trợ giải tham chiếu iterator/mảng.");
          return value
            ? {
                type: value.element ?? element(value),
                readonly: value.readonly,
                readonlyFirst: value.readonlyFirst,
              }
            : undefined;
        }
        if (e.op === "++" || e.op === "--") lvalue(e.expr, value);
        if (e.op === "~" && value && !integralType(value.type))
          report(e, "Toán tử ~ cần số nguyên, bool hoặc char.");
        if (
          value &&
          (value.array ||
            containerKind(value.type) ||
            ["string", "void", "function", "comparator"].includes(value.type) ||
            (["istream", "ostream"].includes(value.type) && e.op !== "!"))
        )
          report(e, "Toán tử này cần giá trị số, char, bool hoặc iterator.");
        return value
          ? {
              ...value,
              type:
                e.op === "!"
                  ? "bool"
                  : !["++", "--"].includes(e.op) &&
                      ["char", "bool"].includes(value.type)
                    ? "int"
                    : value.type,
            }
          : undefined;
      }
      case "conditional": {
        expression(e.test);
        const a = expression(e.yes),
          b = expression(e.no);
        if (!a || !b) return;
        const type = commonType(a.type, b.type);
        if (!type || a.array || b.array) {
          report(
            e,
            "Hai nhánh ?: cần kiểu giá trị tương thích; chưa hỗ trợ ?: làm lvalue.",
          );
          return;
        }
        return { type };
      }
      case "binary": {
        const a = expression(e.left),
          b = expression(e.right),
          assign = [
            "=",
            "+=",
            "-=",
            "*=",
            "/=",
            "%=",
            "&=",
            "|=",
            "^=",
            "<<=",
            ">>=",
          ].includes(e.op);
        if (a?.type === "ostream" && e.op === "<<") {
          if (
            b &&
            (b.array ||
              compound(b.type) ||
              [
                "void",
                "istream",
                "ostream",
                "iterator",
                "comparator",
                "function",
                "initializer",
              ].includes(b.type))
          )
            report(
              e.right,
              "cout cần giá trị đơn, không nhận void hoặc toàn bộ mảng/container, luồng hoặc iterator.",
            );
          return { type: "ostream" };
        }
        if (a?.type === "istream" && e.op === ">>") {
          lvalue(e.right, b);
          if (
            b &&
            (b.array ||
              compound(b.type) ||
              [
                "void",
                "istream",
                "ostream",
                "iterator",
                "function",
                "comparator",
                "initializer",
              ].includes(b.type))
          )
            report(e.right, "cin cần biến hoặc phần tử cụ thể có thể ghi.");
          return { type: "istream" };
        }
        if (
          a &&
          b &&
          [a.type, b.type].some((t) => ["istream", "ostream"].includes(t)) &&
          !["&&", "||"].includes(e.op)
        )
          report(
            e,
            "Luồng cin/cout chỉ hỗ trợ nhập/xuất và chuyển bool trong điều kiện.",
          );
        if (
          ["&", "|", "^", "<<", ">>", "&=", "|=", "^=", "<<=", ">>="].includes(
            e.op,
          )
        ) {
          if ((a && !integralType(a.type)) || (b && !integralType(b.type)))
            report(e, "Toán tử bit cần số nguyên, bool hoặc char.");
        }
        if (assign) {
          lvalue(e.left, a);
          if (a) compatible(a.type, b, e.right);
          if (a?.array) report(e.left, "Không thể gán trực tiếp toàn bộ mảng.");
          return a;
        }
        const iterA = a?.type === "iterator" || a?.array,
          iterB = b?.type === "iterator" || b?.array;
        if (iterA || iterB) {
          if (iterA && iterB) {
            if (e.op === "-") return { type: "long long" };
            if (["==", "!=", "<", ">", "<=", ">="].includes(e.op))
              return { type: "bool" };
          } else if (e.op === "+" || (e.op === "-" && iterA)) {
            const i = iterA ? a : b;
            return {
              type: "iterator",
              element: i?.element ?? (i ? element(i) : "int"),
              readonly: i?.readonly,
            };
          }
          report(e, "Phép toán iterator chưa được hỗ trợ.");
          return;
        }
        if (a && b) {
          if (compound(a.type) || compound(b.type)) {
            if (
              a.type !== b.type ||
              containerKind(a.type) === "priority_queue" ||
              !["==", "!=", "<", ">", "<=", ">="].includes(e.op)
            )
              report(e, "Phép toán container chưa được hỗ trợ.");
            return { type: "bool" };
          }
          if (a.type === "void" || b.type === "void")
            report(e, "Không thể dùng void trong biểu thức.");
          else if (a.type === "string" || b.type === "string") {
            if (!(
              (a.type === b.type &&
                ["+", "==", "!=", "<", ">", "<=", ">="].includes(e.op)) ||
              (e.op === "+" && (a.type === "char" || b.type === "char"))
            ))
              report(e, "Phép toán string này chưa được hỗ trợ trong MVP.");
          } else if (
            e.op === "%" &&
            [a.type, b.type].some((t) => t === "float" || t === "double")
          )
            report(e, "Phép % chỉ áp dụng cho số nguyên.");
        }
        if (["==", "!=", "<", ">", "<=", ">=", "&&", "||"].includes(e.op))
          return { type: "bool" };
        return a && b
          ? {
              type: [a.type, b.type].includes("string")
                ? "string"
                : [a.type, b.type].includes("double")
                  ? "double"
                  : [a.type, b.type].includes("float")
                    ? "float"
                    : [a.type, b.type].includes("size_t")
                      ? "size_t"
                      : [a.type, b.type].includes("long long")
                        ? "long long"
                        : "int",
            }
          : undefined;
      }
      case "call": {
        const args = e.args.map(expression),
          name = e.name.replace(/^std::/, ""),
          binding = e.name.startsWith("std::") ? undefined : find(name);
        if (
          name === "getline" &&
          !binding &&
          (!functions.has(name) || e.name.startsWith("std::"))
        ) {
          arity(name, args, 2, 3, e);
          if (args[0]?.type !== "istream")
            report(e, "Đối số đầu của getline phải là cin.");
          if (args[1]?.type !== "string" || args[1]?.array)
            report(e, "getline cần biến string.");
          if (e.args[1]) lvalue(e.args[1], args[1]);
          if (args[2] && args[2].type !== "char")
            report(e.args[2], "Delimiter getline cần char ASCII.");
          return { type: "istream" };
        }
        if (binding && binding.type !== "function") {
          report(e, `“${name}” là biến, không phải hàm.`, "error", name);
          return;
        }
        if (/^greater<|^less</.test(name)) {
          arity(name, args, 0, 0, e);
          return { type: "comparator" };
        }
        if (
          !binding &&
          BUILTINS.has(name) &&
          (!functions.has(name) || e.name.startsWith("std::"))
        ) {
          if (name === "swap") {
            arity(name, args, 2, 2, e);
            e.args.forEach((a, i) => lvalue(a, args[i]));
            if (
              args[0] &&
              args[1] &&
              (args[0].array ||
                args[1].array ||
                containerKind(args[0].type) ||
                args[0].type !== args[1].type)
            )
              report(e, "swap cần hai biến hoặc phần tử mảng cùng kiểu.");
            return { type: "void" };
          }
          if (name === "make_pair") {
            arity(name, args, 2, 2, e);
            return {
              type: `pair<${args[0]?.type ?? "int"},${args[1]?.type ?? "int"}>`,
            };
          }
          const min = ["abs", "sqrt", "begin", "end"].includes(name)
            ? 1
            : [
                  "sort",
                  "stable_sort",
                  "reverse",
                  "min_element",
                  "max_element",
                  "is_sorted",
                  "unique",
                  "distance",
                  "min",
                  "max",
                  "gcd",
                  "lcm",
                  "pow",
                ].includes(name)
              ? 2
              : 3;
          const max = ["sort", "stable_sort"].includes(name)
            ? 3
            : ["lower_bound", "upper_bound", "binary_search"].includes(name)
              ? 4
              : min;
          arity(name, args, min, max, e);
          if (
            [
              "sort",
              "stable_sort",
              "reverse",
              "fill",
              "iota",
              "rotate",
              "unique",
              "remove",
            ].includes(name) &&
            args[0]?.readonly
          )
            report(e, "Không thể sửa dữ liệu const qua thuật toán.");
          const elem = args[0]?.element ?? (args[0] ? element(args[0]) : "int");
          if (
            [
              "begin",
              "end",
              "lower_bound",
              "upper_bound",
              "find",
              "min_element",
              "max_element",
              "unique",
              "remove",
              "rotate",
            ].includes(name)
          )
            return {
              type: "iterator",
              element: elem,
              readonly: args[0]?.readonly,
            };
          if (["binary_search", "is_sorted"].includes(name))
            return { type: "bool" };
          if (["sort", "stable_sort", "reverse", "fill", "iota"].includes(name))
            return { type: "void" };
          if (["distance", "count"].includes(name))
            return { type: "long long" };
          if (name === "accumulate") return args[2];
          if (name === "sqrt" || name === "pow") return { type: "double" };
          return args[0] ? { ...args[0], readonly: false } : undefined;
        }
        const fn = functions.get(binding?.fn ?? name);
        if (!fn) {
          report(
            e,
            `Hàm “${name}” chưa được định nghĩa hoặc tên hàm bị viết sai.`,
            "error",
            name,
          );
          return;
        }
        arity(name, args, fn.params.length, fn.params.length, e);
        args.forEach((a, i) => {
          const param = fn.params[i];
          if (!param) return;
          compatible(param.type, a, e.args[i]);
          if (param.ref && !param.readonly) {
            lvalue(e.args[i], a);
            if (a?.type !== param.type)
              report(e.args[i], "Tham chiếu không const cần cùng kiểu.");
            if (a?.proxy)
              report(e.args[i], "Không thể gắn bool& tới proxy vector<bool>.");
          }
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
        const init = s.init
          ? expression(s.init)
          : s.args
            ? construct(s.type, s.args.map(expression), s.args, s)
            : undefined;
        const type = s.type === "auto" ? (init?.type ?? "auto") : s.type;
        if (s.type === "auto" && (!init || init.type === "initializer"))
          report(
            s,
            "auto cần biểu thức khởi tạo có kiểu rõ ràng.",
            "error",
            s.name,
          );
        if (s.size) expression(s.size);
        if (init) compatible(type, init, s.init ?? s);
        if (
          containerKind(type) &&
          !["vector", "map", "set"].includes(containerKind(type) ?? "") &&
          !isPair(type) &&
          s.items?.length
        )
          report(
            s,
            "stack, queue và priority_queue hiện hỗ trợ khởi tạo rỗng.",
          );
        s.items?.forEach((item) =>
          compatible(
            isPair(type)
              ? templateArgs(type)[s.items!.indexOf(item)]
              : containerKind(type)
                ? elementType(type)
                : type,
            expression(item),
            item,
          ),
        );
        if (s.ref) {
          if (
            !s.readonly &&
            s.type !== "auto" &&
            isPair(type) &&
            init?.readonlyFirst
          )
            report(
              s,
              "Entry map có khóa const; dùng auto& hoặc bản sao pair tường minh.",
            );
          if (!s.init) report(s, "Tham chiếu cần được khởi tạo.");
          else if (!s.readonly) {
            lvalue(s.init, init);
            if (init?.type !== type)
              report(s, "Tham chiếu không const cần cùng kiểu.");
            if (init?.proxy)
              report(s, "Không thể gắn bool& tới proxy vector<bool>.");
          }
        }
        if (
          s.readonly &&
          !s.init &&
          !s.args &&
          !s.items &&
          !compound(type) &&
          type !== "string"
        )
          report(s, "const cần được khởi tạo.");
        const size =
          s.size?.kind === "literal" ? Number(s.size.value) : undefined;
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
        scope.set(s.name, {
          type,
          array: !!s.size,
          size,
          readonly: s.readonly,
          element: init?.element,
          fn: init?.fn,
          readonlyFirst: s.type === "auto" ? init?.readonlyFirst : undefined,
          items: init?.type !== "initializer" ? init?.items : undefined,
        });
        return;
      }
      case "declarations":
        s.body.forEach(statement);
        return;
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
      case "range-for": {
        const target = expression(s.target);
        if (target && !sequence(target))
          report(s.target, "Range-for cần mảng, vector hoặc string.");
        const type =
          s.type === "auto" ? (target ? element(target) : "int") : s.type;
        if (s.ref && !s.readonly && target?.readonly)
          report(s, "Tham chiếu không const không được trỏ vào dữ liệu const.");
        if (s.ref && !s.readonly && target?.type === "vector<bool>")
          report(
            s,
            "vector<bool> không hỗ trợ auto& hoặc bool&; hãy duyệt theo giá trị.",
          );
        scopes.push(
          new Map([
            [
              s.name,
              {
                type,
                readonly:
                  s.readonly ||
                  (s.ref && containerKind(target?.type ?? "int") === "set"),
                readonlyFirst:
                  (s.ref || s.type === "auto") &&
                  containerKind(target?.type ?? "int") === "map",
              },
            ],
          ]),
        );
        loopDepth++;
        statement(s.body);
        loopDepth--;
        scopes.pop();
        return;
      }
      case "for":
      case "while":
        scopes.push(new Map());
        loopDepth++;
        if (s.kind === "for" && s.init) statement(s.init);
        if (s.test) expression(s.test);
        if (s.kind === "for" && s.update) expression(s.update);
        scoped(s.body);
        loopDepth--;
        scopes.pop();
        return;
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
          const value = expression(e);
          lvalue(e, value);
          if (value && (value.array || containerKind(value.type)))
            report(e, "cin cần biến hoặc phần tử cụ thể.");
        });
        return;
      case "output":
        s.values.forEach((e) => {
          const value = expression(e);
          if (
            value &&
            (value.array ||
              containerKind(value.type) ||
              ["void", "iterator", "comparator", "function"].includes(
                value.type,
              ))
          )
            report(
              e,
              "cout cần giá trị đơn, không nhận void hoặc toàn bộ mảng/container.",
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
    for (const param of fn.params) {
      if (scopes[1].has(param.name))
        report(
          fn,
          `Tham số “${param.name}” bị trùng tên.`,
          "error",
          param.name,
        );
      scopes[1].set(param.name, { type: param.type, readonly: param.readonly });
    }
    statement(fn.body);
  }
  return issues.sort((a, b) => a.from - b.from);
}
