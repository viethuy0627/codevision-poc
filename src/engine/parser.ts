import { tokenize, type Token } from "./lexer";
import {
  CodeError,
  type Expr,
  type Stmt,
  type Program,
  type DataType,
} from "./types";
import { SCALAR_TYPES, CONTAINERS, containerKind } from "./library";
const types = new Set([
  "pair",
  "int",
  "double",
  "float",
  "bool",
  "char",
  "string",
  "void",
  "long",
  "size_t",
  "auto",
  ...CONTAINERS,
]);
const reserved = new Set([
  "if",
  "else",
  "for",
  "while",
  "return",
  "break",
  "continue",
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
  "true",
  "false",
  "cin",
  "cout",
  "endl",
  "using",
  "typedef",
  "namespace",
  ...types,
]);
const precedence: Record<string, number> = {
  "=": 1,
  "+=": 1,
  "-=": 1,
  "*=": 1,
  "/=": 1,
  "%=": 1,
  "&=": 1,
  "|=": 1,
  "^=": 1,
  "<<=": 1,
  ">>=": 1,
  "||": 3,
  "&&": 4,
  "|": 5,
  "^": 6,
  "&": 7,
  "==": 8,
  "!=": 8,
  "<": 9,
  ">": 9,
  "<=": 9,
  ">=": 9,
  "<<": 10,
  ">>": 10,
  "+": 11,
  "-": 11,
  "*": 12,
  "/": 12,
  "%": 12,
};
export class Parser {
  private tokens: Token[];
  private i = 0;
  private depth = 0;
  private typeDepth = 0;
  private aliases = [new Map<string, DataType>()];
  private alias(name: string) {
    for (const scope of this.aliases.slice().reverse())
      if (scope.has(name)) return scope.get(name);
  }
  private aliasDeclaration(): Stmt {
    const pos = this.take(),
      namespace = pos.text === "using" && this.match("namespace");
    if (namespace) {
      this.expect("std");
      this.expect(";");
      return { ...pos, kind: "empty" };
    }
    let name: string, type: DataType;
    if (pos.text === "using") {
      name = this.identifier();
      this.expect("=");
      type = this.type();
    } else {
      type = this.type();
      name = this.identifier();
    }
    if (["auto", "void"].includes(type))
      this.fail("Bí danh cần kiểu dữ liệu cụ thể, khác void.");
    const scope = this.aliases.at(-1)!;
    if (scope.has(name))
      this.fail("Bí danh đã được khai báo trong phạm vi này.");
    this.expect(";");
    scope.set(name, type);
    return { ...pos, kind: "empty" };
  }
  constructor(source: string) {
    this.tokens = tokenize(source);
  }
  private peek() {
    return this.tokens[this.i];
  }
  private is(text: string) {
    return this.peek().text === text;
  }
  private take() {
    return this.tokens[this.i++];
  }
  private match(text: string) {
    if (this.is(text)) {
      this.take();
      return true;
    }
    return false;
  }
  private fail(message: string): never {
    const p = this.peek();
    throw new CodeError(message, p.line, p.column);
  }
  private expect(text: string) {
    if (text === ">" && this.is(">>")) {
      const token = this.peek();
      this.tokens[this.i] = { ...token, text: ">", column: token.column + 1 };
      return;
    }
    if (!this.match(text))
      this.fail(`Cần “${text}”, nhận được “${this.peek().text}”.`);
  }
  private identifier() {
    const t = this.peek();
    if (t.kind !== "id" || reserved.has(t.text))
      this.fail(`Tên “${t.text}” không hợp lệ hoặc cú pháp chưa được hỗ trợ.`);
    this.take();
    return t.text;
  }
  private type(): DataType {
    if (this.match("std")) this.expect("::");
    const t = this.take();
    const alias = this.alias(t.text);
    if (alias) return alias;
    if (t.text === "long") {
      this.expect("long");
      return "long long";
    }
    if (
      CONTAINERS.has(t.text as import("./types").ContainerKind) ||
      ["pair", "greater", "less"].includes(t.text)
    ) {
      if (++this.typeDepth > 8) this.fail("Kiểu lồng nhau tối đa 8 lớp.");
      this.expect("<");
      const args = [this.type()];
      while (this.match(",")) args.push(this.type());
      this.expect(">");
      this.typeDepth--;
      if (args.some((x) => ["void", "auto"].includes(x)))
        this.fail("Phần tử cần kiểu cụ thể.");
      const n = t.text;
      if (
        n === "map" || n === "pair"
          ? args.length !== 2
          : n === "priority_queue"
            ? ![1, 3].includes(args.length)
            : args.length !== 1
      )
        this.fail("Số đối số template không phù hợp.");
      if (
        n === "priority_queue" &&
        args.length === 3 &&
        (args[1] !== `vector<${args[0]}>` ||
          ![`greater<${args[0]}>`, `less<${args[0]}>`].includes(args[2]))
      )
        this.fail("Heap cần vector<T> và greater<T>/less<T> cùng kiểu.");
      return `${n}<${args.join(",")}>` as DataType;
    }
    if (!types.has(t.text))
      throw new CodeError(
        `Kiểu “${t.text}” chưa được hỗ trợ.`,
        t.line,
        t.column,
      );
    return t.text as DataType;
  }
  private isType() {
    return (
      this.peek().kind === "id" &&
      (types.has(this.peek().text) ||
        this.alias(this.peek().text) !== undefined ||
        (this.is("std") && types.has(this.tokens[this.i + 2]?.text)))
    );
  }
  parse(): Program {
    const program: Program = { functions: [], globals: [] };
    while (this.peek().kind !== "eof") {
      if (this.is("using") || this.is("typedef")) {
        this.aliasDeclaration();
        continue;
      }
      const readonly = this.match("const");
      const pos = this.peek(),
        type = this.type(),
        ref = this.match("&"),
        name = this.identifier();
      const functionLike =
        this.is("(") &&
        (this.tokens[this.i + 1]?.text === ")" ||
          this.tokens[this.i + 1]?.text === "const" ||
          types.has(this.tokens[this.i + 1]?.text) ||
          this.tokens[this.i + 1]?.text === "std");
      if (functionLike && this.match("(")) {
        if (readonly || ref || type === "auto")
          this.fail("Chưa hỗ trợ hàm trả về const, tham chiếu hoặc auto.");
        const params: import("./types").FunctionNode["params"] = [];
        if (!this.is(")")) {
          do {
            const readonly = this.match("const");
            const type = this.type();
            if (type === "void") this.fail("Tham số void chưa được hỗ trợ.");
            if (type === "auto") this.fail("auto chưa hỗ trợ cho tham số hàm.");
            const ref = this.match("&");
            params.push({ type, readonly, ref, name: this.identifier() });
            if (params.length > 16) this.fail("Tối đa 16 tham số.");
          } while (this.match(","));
        }
        this.expect(")");
        if (!this.is("{"))
          this.fail("Hàm cần có phần thân; prototype chưa được hỗ trợ.");
        if (program.functions.some((f) => f.name === name))
          this.fail("Không hỗ trợ overload hoặc định nghĩa hàm trùng tên.");
        program.functions.push({
          ...pos,
          name,
          type,
          params,
          body: this.statement(),
        });
      } else {
        program.globals.push(
          this.declarationList(pos, type, name, readonly, ref),
        );
        this.expect(";");
      }
    }
    const main = program.functions.find((f) => f.name === "main");
    if (!main || main.type !== "int" || main.params.length)
      this.fail("Chương trình cần hàm int main() không có tham số.");
    return program;
  }
  private declarationList(
    pos: Token,
    type: DataType,
    name: string,
    readonly = false,
    ref = false,
  ): Stmt {
    const body = [this.declaration(pos, type, name, readonly, ref)];
    while (this.match(",")) {
      const next = this.peek(),
        ref = this.match("&");
      body.push(this.declaration(next, type, this.identifier(), readonly, ref));
    }
    return body.length === 1 ? body[0] : { ...pos, kind: "declarations", body };
  }
  private declaration(
    pos: Token,
    type: DataType,
    name: string,
    readonly = false,
    ref = false,
  ): Stmt {
    if (type === "void") this.fail("Không thể khai báo biến void.");
    let size: Expr | undefined,
      init: Expr | undefined,
      items: Expr[] | undefined,
      args: Expr[] | undefined;
    if (this.match("[")) {
      if (!this.is("]")) size = this.expression();
      this.expect("]");
      if (this.is("[")) this.fail("Mảng nhiều chiều chưa được hỗ trợ.");
      if (!size && !this.is("="))
        this.fail("Mảng cần kích thước hoặc danh sách khởi tạo.");
    }
    const array = this.tokens[this.i - 1]?.text === "]";
    const equals = this.match("=");
    if (equals || this.is("{")) {
      if (this.match("{")) {
        items = [];
        if (!this.is("}")) {
          do {
            items.push(this.expression());
          } while (this.match(",") && !this.is("}"));
        }
        this.expect("}");
        if (!array && !containerKind(type) && !type.startsWith("pair<"))
          this.fail("Danh sách khởi tạo chỉ hỗ trợ cho mảng và container.");
      } else {
        init = this.expression();
        if (array) this.fail("Khởi tạo mảng bằng danh sách { ... }.");
      }
    } else if (this.match("(")) {
      args = this.arguments(")");
    }
    if (array && !size)
      size = {
        kind: "literal",
        value: items?.length ?? 0,
        type: "int",
        line: pos.line,
        column: pos.column,
      };
    return {
      ...pos,
      kind: "declare",
      type,
      name,
      size,
      init,
      items,
      args,
      readonly,
      ref,
    };
  }
  private arguments(end: string) {
    const args: Expr[] = [];
    if (!this.is(end)) {
      do {
        args.push(this.expression());
      } while (this.match(","));
    }
    this.expect(end);
    return args;
  }
  statement(): Stmt {
    if (++this.depth > 100)
      this.fail("Cú pháp lồng nhau quá sâu (tối đa 100).");
    try {
      return this.statementInner();
    } finally {
      this.depth--;
    }
  }
  private statementInner(): Stmt {
    const pos = this.peek();
    if (this.is("using") || this.is("typedef")) return this.aliasDeclaration();
    if (this.match("{")) {
      this.aliases.push(new Map());
      const body: Stmt[] = [];
      while (!this.is("}")) {
        if (this.peek().kind === "eof") this.fail("Thiếu dấu “}”.");
        body.push(this.statement());
      }
      this.expect("}");
      this.aliases.pop();
      return { ...pos, kind: "block", body };
    }
    if (this.match(";")) return { ...pos, kind: "empty" };
    if (this.isType() || this.is("const")) {
      const readonly = this.match("const");
      const type = this.type(),
        ref = this.match("&"),
        name = this.identifier(),
        s = this.declarationList(pos, type, name, readonly, ref);
      this.expect(";");
      return s;
    }
    if (this.match("if")) {
      this.expect("(");
      const test = this.expression();
      this.expect(")");
      const then = this.statement(),
        otherwise = this.match("else") ? this.statement() : undefined;
      return { ...pos, kind: "if", test, then, otherwise };
    }
    if (this.match("while")) {
      this.expect("(");
      const test = this.expression();
      this.expect(")");
      return { ...pos, kind: "while", test, body: this.statement() };
    }
    if (this.match("for")) {
      this.expect("(");
      let init: Stmt | undefined;
      if (!this.is(";")) {
        if (this.isType() || this.is("const")) {
          const readonly = this.match("const");
          const p = this.peek(),
            type = this.type();
          const ref = this.match("&"),
            name = this.identifier();
          if (this.match(":")) {
            const target = this.expression();
            this.expect(")");
            return {
              ...pos,
              kind: "range-for",
              type,
              name,
              ref,
              readonly,
              target,
              body: this.statement(),
            };
          }
          init = this.declarationList(p, type, name, readonly, ref);
        } else init = { ...this.peek(), kind: "expr", expr: this.expression() };
      }
      this.expect(";");
      const test = this.is(";") ? undefined : this.expression();
      this.expect(";");
      const updates: Expr[] = [];
      if (!this.is(")")) {
        do {
          updates.push(this.expression());
        } while (this.match(","));
      }
      const update =
        updates.length > 1
          ? { ...updates[0], kind: "sequence" as const, items: updates }
          : updates[0];
      this.expect(")");
      return {
        ...pos,
        kind: "for",
        init,
        test,
        update,
        body: this.statement(),
      };
    }
    if (this.match("return")) {
      const expr = this.is(";") ? undefined : this.expression();
      this.expect(";");
      return { ...pos, kind: "return", expr };
    }
    for (const kind of ["break", "continue"] as const)
      if (this.match(kind)) {
        this.expect(";");
        return { ...pos, kind };
      }
    const qualified = this.is("std") && this.tokens[this.i + 1]?.text === "::";
    const stream = this.tokens[this.i + (qualified ? 2 : 0)]?.text;
    if (stream === "cout" || stream === "cin") {
      if (qualified) {
        this.take();
        this.take();
      }
      this.take();
      const values: Expr[] = [];
      const output = stream === "cout";
      do {
        this.expect(output ? "<<" : ">>");
        values.push(this.expression(1, true));
      } while (this.is(output ? "<<" : ">>"));
      this.expect(";");
      return output
        ? { ...pos, kind: "output", values }
        : { ...pos, kind: "input", targets: values };
    }
    const expr = this.expression();
    this.expect(";");
    return { ...pos, kind: "expr", expr };
  }
  private expression(min = 1, stopShift = false): Expr {
    if (++this.depth > 100) this.fail("Biểu thức lồng nhau quá sâu.");
    try {
      let left = this.prefix();
      while (true) {
        if (min <= 2 && this.match("?")) {
          const yes = this.expression();
          this.expect(":");
          const no = this.expression(1, stopShift);
          left = { ...left, kind: "conditional", test: left, yes, no };
          continue;
        }
        if (
          (precedence[this.peek().text] ?? 0) < min ||
          (stopShift && ["<<", ">>"].includes(this.peek().text))
        )
          break;
        const token = this.take(),
          p = precedence[token.text];
        const right = this.expression(p + (p === 1 ? 0 : 1), stopShift);
        left = { ...token, kind: "binary", op: token.text, left, right };
      }
      return left;
    } finally {
      this.depth--;
    }
  }
  private prefix(): Expr {
    if (this.isType()) {
      const pos = this.peek(),
        type = this.type();
      this.expect("(");
      return { ...pos, kind: "construct", type, args: this.arguments(")") };
    }
    const pos = this.take();
    let e: Expr;
    if (pos.kind === "number") {
      const unsigned = /ull$/i.test(pos.text),
        integer = !pos.text.includes("."),
        digits = pos.text.replace(/ull$|ll$/i, "");
      if (
        integer &&
        (unsigned || /ll$/i.test(pos.text) || BigInt(digits) > 2147483647n)
      ) {
        const value = BigInt(digits);
        if (value > (unsigned ? 18446744073709551615n : 9223372036854775807n))
          throw new CodeError(
            "Số nằm ngoài phạm vi 64 bit.",
            pos.line,
            pos.column,
          );
        return {
          ...pos,
          kind: "literal",
          type: unsigned ? "size_t" : "long long",
          value: digits,
        };
      }
      const value = Number(pos.text);
      if (
        !Number.isFinite(value) ||
        (!pos.text.includes(".") && value > 2147483647)
      )
        throw new CodeError(
          "Số nằm ngoài phạm vi được hỗ trợ.",
          pos.line,
          pos.column,
        );
      e = {
        ...pos,
        kind: "literal",
        value,
        type: pos.text.includes(".") ? "double" : "int",
      };
    } else if (pos.kind === "string" || pos.kind === "char")
      e = { ...pos, kind: "literal", value: pos.text, type: pos.kind };
    else if (pos.text === "true" || pos.text === "false")
      e = { ...pos, kind: "literal", value: pos.text === "true", type: "bool" };
    else if (pos.text === "{") {
      e = { ...pos, kind: "list", items: this.arguments("}") };
    } else if (pos.text === "(") {
      e = this.expression();
      this.expect(")");
    } else if (["!", "~", "-", "+", "++", "--", "*"].includes(pos.text)) {
      if (++this.depth > 100) this.fail("Biểu thức quá sâu.");
      try {
        e = { ...pos, kind: "unary", op: pos.text, expr: this.prefix() };
      } finally {
        this.depth--;
      }
    } else if (
      pos.kind === "id" &&
      (!reserved.has(pos.text) || ["endl", "cin"].includes(pos.text))
    ) {
      let name = pos.text;
      const qualified = name === "std";
      if (name === "std") {
        this.expect("::");
        name = this.take().text;
      }
      if ((name === "greater" || name === "less") && this.match("<")) {
        const type = this.type();
        if (
          !SCALAR_TYPES.has(type) &&
          type !== "long long" &&
          !type.startsWith("pair<")
        )
          this.fail("Comparator chỉ hỗ trợ kiểu cơ bản.");
        this.expect(">");
        name += `<${type}>`;
      }
      e = { ...pos, kind: "name", name: qualified ? "std::" + name : name };
    } else
      throw new CodeError(
        `Cú pháp “${pos.text}” chưa được hỗ trợ hoặc thiếu biểu thức.`,
        pos.line,
        pos.column,
      );
    while (true) {
      if (this.is(".") || this.is("->")) {
        const arrow = this.take().text === "->";
        if (arrow) e = { ...pos, kind: "unary", op: "*", expr: e };
        const name = this.identifier();
        if (this.match("("))
          e = {
            ...pos,
            kind: "method",
            target: e,
            name,
            args: this.arguments(")"),
          };
        else e = { ...pos, kind: "member", target: e, name };
      } else if (this.match("[")) {
        const index = this.expression();
        this.expect("]");
        e = { ...pos, kind: "index", target: e, index };
      } else if (this.match("(")) {
        if (e.kind !== "name") this.fail("Chỉ hỗ trợ gọi hàm theo tên.");
        const args: Expr[] = [];
        if (!this.is(")")) {
          do {
            args.push(this.expression());
          } while (this.match(","));
        }
        this.expect(")");
        e = { ...pos, kind: "call", name: e.name, args };
      } else if (this.is("++") || this.is("--"))
        e = {
          ...pos,
          kind: "unary",
          op: this.take().text,
          expr: e,
          postfix: true,
        };
      else break;
    }
    return e;
  }
}
