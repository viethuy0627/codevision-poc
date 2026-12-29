import {
  snippetCompletion,
  type CompletionContext,
  type Completion,
} from "@codemirror/autocomplete";
import { BUILTINS, containerKind, methodSpec } from "./engine/library";
import { Parser } from "./engine/parser";
import type { DataType, Stmt } from "./engine/types";
const signatures: Record<string, string> = {
  getline: "(cin,string[,delimiter])",
  push_back: "(value) → void",
  resize: "(size[, value]) → void",
  insert: "(pos,value) / (value)",
  erase: "(pos[,last]) / (key)",
  sort: "(first,last[,comp])",
  lower_bound: "(first,last,value)",
  accumulate: "(first,last,initial)",
  make_pair: "(first,second)",
  substr: "(pos[,count])",
  at: "(index/key) → phần tử",
};
const methodNames = [
  "size",
  "empty",
  "push_back",
  "pop_back",
  "front",
  "back",
  "at",
  "begin",
  "end",
  "clear",
  "resize",
  "reserve",
  "capacity",
  "assign",
  "insert",
  "erase",
  "push",
  "pop",
  "top",
  "find",
  "count",
  "lower_bound",
  "upper_bound",
  "length",
  "substr",
];
function declarations(code: string) {
  const names = new Map<string, DataType>();
  try {
    const p = new Parser(code).parse();
    const walk = (s: Stmt) => {
      if (s.kind === "declare") names.set(s.name, s.type);
      if (s.kind === "block" || s.kind === "declarations") s.body.forEach(walk);
      if (s.kind === "if") {
        walk(s.then);
        if (s.otherwise) walk(s.otherwise);
      }
      if (["for", "while", "range-for"].includes(s.kind)) {
        const x = s as Extract<Stmt, { kind: "for" | "while" | "range-for" }>;
        if (x.kind === "for" && x.init) walk(x.init);
        walk(x.body);
      }
    };
    p.globals.forEach(walk);
    p.functions.forEach((f) => {
      names.set(f.name, f.type);
      f.params.forEach((p) => names.set(p.name, p.type));
      walk(f.body);
    });
  } catch {
    // Best effort while the document is incomplete; the linter remains authoritative.
    for (const m of code.matchAll(
      /\b(int|long\s+long|double|float|bool|char|string|auto|(?:vector|stack|queue|priority_queue|map|set|pair)<[^;{}()]+>)\s*&?\s*([A-Za-z_]\w*)/g,
    ))
      names.set(m[2], m[1].replace(/\s+/g, " ") as DataType);
  }
  return names;
}
export function cppCompletion(context: CompletionContext) {
  const word = context.matchBefore(/[A-Za-z_]\w*/);
  if (!word && !context.explicit && !context.matchBefore(/\.\s*/)) return null;
  const from = word?.from ?? context.pos,
    prefix = context.state.sliceDoc(0, from),
    code = context.state.doc.toString();
  const names = declarations(code),
    member = prefix.match(/([A-Za-z_]\w*)\.$/);
  if (member) {
    const type = names.get(member[1]);
    const options: Completion[] = methodNames
      .filter((name) => !type || methodSpec(type, name))
      .map((label) => ({
        label,
        type: "method",
        detail: signatures[label] ?? "()",
        info: type
          ? `${type} · ${label}${signatures[label] ?? "()"}`
          : "Gợi ý tên API; kiểu dữ liệu được kiểm tra bởi linter.",
      }));
    if (type?.startsWith("pair<"))
      return {
        from,
        options: [
          { label: "first", type: "property" },
          { label: "second", type: "property" },
        ],
      };
    return { from, options, validFor: /^\w*$/ };
  }
  const options: Completion[] = [...names].map(([label, type]) => ({
    label,
    type: containerKind(type) ? "variable" : "variable",
    detail: type,
  }));
  for (const label of BUILTINS)
    options.push({
      label,
      type: "function",
      detail: signatures[label] ?? "STL được hỗ trợ",
    });
  options.push(
    ...[
      "vector",
      "map",
      "set",
      "pair",
      "stack",
      "queue",
      "priority_queue",
      "int",
      "long long",
      "bool",
      "string",
      "const",
      "auto",
      "using",
      "typedef",
      "return",
      "break",
      "continue",
      "cout",
      "cin",
    ].map((label) => ({ label, type: "keyword" })),
  );
  options.push(
    snippetCompletion("for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n    ${}\n}", {
      label: "for-index",
      detail: "Vòng lặp theo chỉ số",
    }),
    snippetCompletion("for (const auto& ${value} : ${values}) {\n    ${}\n}", {
      label: "for-range",
      detail: "Duyệt không sao chép",
    }),
    snippetCompletion("if (${condition}) {\n    ${}\n}", {
      label: "if-block",
      detail: "Nhánh điều kiện",
    }),
  );
  return { from, options, validFor: /^[\w ]*$/ };
}
