import { CodeError, type Position } from "./types";
import { STANDARD_HEADERS } from "./library";
export interface Token extends Position {
  text: string;
  kind: "id" | "number" | "string" | "char" | "symbol" | "eof";
}
export function tokenize(source: string): Token[] {
  if (source.length > 30000)
    throw new CodeError("Mã nguồn vượt giới hạn 30.000 ký tự.");
  const tokens: Token[] = [];
  let i = 0,
    line = 1,
    column = 1;
  const take = () => {
    const c = source[i++];
    if (c === "\n") {
      line++;
      column = 1;
    } else column++;
    return c;
  };
  while (i < source.length) {
    const c = source[i],
      pos = { line, column };
    if (/\s/.test(c)) {
      take();
      continue;
    }
    if (c === "#") {
      let directive = "";
      while (i < source.length && source[i] !== "\n") directive += take();
      if (
        !STANDARD_HEADERS.includes(
          directive
            .replace(/\s*\/\/.*$/, "")
            .match(/^#\s*include\s*<([^>]+)>\s*$/)?.[1] ?? "",
        )
      )
        throw new CodeError(
          `Header chưa được hỗ trợ. Các header hiện có: ${STANDARD_HEADERS.join(", ")}.`,
          line,
          pos.column,
        );
      continue;
    }
    if (source.slice(i, i + 2) === "//") {
      while (i < source.length && source[i] !== "\n") take();
      continue;
    }
    if (source.slice(i, i + 2) === "/*") {
      take();
      take();
      while (i < source.length && source.slice(i, i + 2) !== "*/") take();
      if (i === source.length)
        throw new CodeError("Chú thích chưa đóng.", pos.line, pos.column);
      take();
      take();
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let text = "";
      while (i < source.length && /[A-Za-z_0-9]/.test(source[i]))
        text += take();
      tokens.push({ ...pos, text, kind: "id" });
      continue;
    }
    if (/[0-9]/.test(c)) {
      let text = "";
      while (i < source.length && /[0-9]/.test(source[i])) text += take();
      if (source[i] === ".") {
        text += take();
        while (i < source.length && /[0-9]/.test(source[i])) text += take();
      }
      if (source.slice(i, i + 3).toLowerCase() === "ull") {
        text += take() + take() + take();
      } else if (source.slice(i, i + 2).toLowerCase() === "ll") {
        text += take() + take();
      }
      tokens.push({ ...pos, text, kind: "number" });
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = take();
      let text = "";
      let closed = false;
      while (i < source.length) {
        let ch = take();
        if (ch === quote) {
          closed = true;
          break;
        }
        if (ch === "\n") break;
        if (ch === "\\") {
          ch = take();
          const escapes: Record<string, string> = {
            n: "\n",
            t: "\t",
            r: "\r",
            "\\": "\\",
            "'": "'",
            '"': '"',
            "0": "\0",
          };
          if (!(ch in escapes))
            throw new CodeError(
              "Escape chưa được hỗ trợ.",
              pos.line,
              pos.column,
            );
          ch = escapes[ch];
        }
        text += ch;
      }
      if (!closed)
        throw new CodeError(
          "Chuỗi hoặc ký tự chưa đóng.",
          pos.line,
          pos.column,
        );
      if (quote === "'" && text.length !== 1)
        throw new CodeError(
          "char phải chứa đúng một ký tự.",
          pos.line,
          pos.column,
        );
      if (quote === "'" && text.charCodeAt(0) > 127)
        throw new CodeError(
          "MVP chỉ hỗ trợ char ASCII (0–127).",
          pos.line,
          pos.column,
        );
      tokens.push({ ...pos, text, kind: quote === '"' ? "string" : "char" });
      continue;
    }
    const three = source.slice(i, i + 3);
    if (["<<=", ">>="].includes(three)) {
      take();
      take();
      take();
      tokens.push({ ...pos, text: three, kind: "symbol" });
      continue;
    }
    const two = source.slice(i, i + 2);
    if (
      [
        "++",
        "--",
        "+=",
        "-=",
        "*=",
        "/=",
        "%=",
        "&=",
        "|=",
        "^=",
        "==",
        "!=",
        "<=",
        ">=",
        "&&",
        "||",
        "<<",
        ">>",
        "::",
        "->",
      ].includes(two)
    ) {
      take();
      take();
      tokens.push({ ...pos, text: two, kind: "symbol" });
      continue;
    }
    if ("{}()[];,+-*/%!=<>.:&|^~?".includes(c)) {
      tokens.push({ ...pos, text: take(), kind: "symbol" });
      continue;
    }
    throw new CodeError(`Ký hiệu “${c}” chưa được hỗ trợ.`, line, column);
  }
  tokens.push({ text: "<eof>", kind: "eof", line, column });
  return tokens;
}
