export type ScalarType =
  | "int"
  | "long long"
  | "size_t"
  | "double"
  | "float"
  | "bool"
  | "char"
  | "string"
  | "void";
export type ContainerKind =
  "vector" | "stack" | "queue" | "priority_queue" | "map" | "set";
export type DataType =
  | ScalarType
  | `${ContainerKind | "pair"}<${string}>`
  | "auto"
  | "iterator"
  | "initializer"
  | "comparator"
  | "function"
  | "istream"
  | "ostream";
export type Scalar = number | string | boolean | null;
export type SnapshotValue = Scalar | SnapshotValue[];
export interface Position {
  line: number;
  column: number;
}
export type Expr = Position &
  (
    | { kind: "literal"; value: Scalar; type: DataType }
    | { kind: "name"; name: string }
    | { kind: "binary"; op: string; left: Expr; right: Expr }
    | { kind: "conditional"; test: Expr; yes: Expr; no: Expr }
    | { kind: "unary"; op: string; expr: Expr; postfix?: boolean }
    | { kind: "index"; target: Expr; index: Expr }
    | { kind: "call"; name: string; args: Expr[] }
    | { kind: "method"; target: Expr; name: string; args: Expr[] }
    | { kind: "member"; target: Expr; name: string }
    | { kind: "construct"; type: DataType; args: Expr[]; list?: boolean }
    | { kind: "list"; items: Expr[] }
    | { kind: "sequence"; items: Expr[] }
  );
export type Stmt = Position &
  (
    | { kind: "block"; body: Stmt[] }
    | {
        kind: "declare";
        type: DataType;
        name: string;
        size?: Expr;
        init?: Expr;
        items?: Expr[];
        args?: Expr[];
        readonly?: boolean;
        ref?: boolean;
      }
    | { kind: "declarations"; body: Stmt[] }
    | {
        kind: "range-for";
        type: DataType;
        name: string;
        readonly?: boolean;
        ref?: boolean;
        target: Expr;
        body: Stmt;
      }
    | { kind: "expr"; expr: Expr }
    | { kind: "if"; test: Expr; then: Stmt; otherwise?: Stmt }
    | { kind: "while"; test: Expr; body: Stmt }
    | { kind: "for"; init?: Stmt; test?: Expr; update?: Expr; body: Stmt }
    | { kind: "return"; expr?: Expr }
    | { kind: "break" | "continue" | "empty" }
    | { kind: "output"; values: Expr[] }
    | { kind: "input"; targets: Expr[] }
  );
export interface FunctionNode extends Position {
  name: string;
  type: DataType;
  params: { name: string; type: DataType; readonly?: boolean; ref?: boolean }[];
  body: Stmt;
}
export interface Program {
  functions: FunctionNode[];
  globals: Stmt[];
}
export interface Variable {
  id: string;
  name: string;
  type: string;
  value: SnapshotValue;
  scope: string;
  address: string;
  container?: ContainerKind;
  capacity?: number;
  referenceTo?: string;
  readonly?: boolean;
  heapOrder?: "min" | "max";
}
export interface Frame {
  id: number;
  name: string;
  line: number;
  variables: Variable[];
}
export interface Access {
  name: string;
  index: number;
  mode: "read" | "write";
}
export interface TraceStep extends Position {
  id: number;
  event: string;
  scope: string;
  before: Variable[];
  variables: Variable[];
  stack: Frame[];
  changes: string[];
  output: string;
  explanation: string;
  condition?: boolean;
  accesses: Access[];
}
export interface Diagnostic extends Position {
  message: string;
}
export interface RunResult {
  steps: TraceStep[];
  error?: Diagnostic;
  duration: number;
}
export class CodeError extends Error {
  constructor(
    message: string,
    public line = 1,
    public column = 1,
  ) {
    super(message);
  }
}
export interface LanguageAdapter {
  id: string;
  name: string;
  execute: (code: string, input: string) => RunResult;
}
