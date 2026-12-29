import { describe, expect, it } from "vitest";
import { cppAdapter } from "../src/engine/runtime";
import { Parser } from "../src/engine/parser";
import { examples } from "../src/examples";
const run = (body: string, input = "") =>
  cppAdapter.execute(`int main(){${body} return 0;}`, input);
const output = (body: string, input = "") => {
  const r = run(body, input);
  expect(r.error).toBeUndefined();
  return r.steps.at(-1)?.output;
};
describe("bài mẫu chạy thật", () => {
  for (const e of examples)
    it(e.name, () => {
      const r = cppAdapter.execute(e.code, e.input);
      expect(r.error).toBeUndefined();
      expect(r.steps.at(-1)?.output).toBe(e.expected);
    });
});
describe("ngữ nghĩa và luồng thực thi", () => {
  it("nhập, tính tổng, chia nguyên, modulo âm", () =>
    expect(
      output(
        'int a; int b; cin >> a >> b; cout << a+b << " " << a/b << " " << -7%3;',
        "12 5",
      ),
    ).toBe("17 2 -1"));
  it("if/else, while, for, break, continue", () =>
    expect(
      output(
        "int s=0; for(int i=0;i<8;i++){if(i==2)continue; if(i==5)break; s+=i;} while(s<10)s++; cout<<s;",
      ),
    ).toBe("10"));
  it("short circuit không truy cập chỉ số ngoài mảng", () =>
    expect(
      output(
        "int a[]={1}; int i=-1; if(i>=0 && a[i]>0)cout<<0; if(true || a[8]>0)cout<<1;",
      ),
    ).toBe("1"));
  it("phạm vi biến shadowing", () =>
    expect(output("int x=1; {int x=2; cout<<x;} cout<<x;")).toBe("21"));
  it("tham trị không thay đổi biến gọi", () => {
    const r = cppAdapter.execute(
      "int f(int n){n+=2;return n;} int main(){int x=3;cout<<f(x)<<x;return 0;}",
      "",
    );
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("53");
  });
  it("đệ quy có frame riêng và return đúng", () => {
    const e = examples.find((e) => e.id === "factorial")!;
    const r = cppAdapter.execute(e.code, "6");
    expect(r.steps.at(-1)?.output).toBe("720\n");
    expect(Math.max(...r.steps.map((s) => s.stack.length))).toBe(7);
    expect(
      r.steps.some(
        (s) => s.stack.filter((f) => f.name === "factorial").length === 6,
      ),
    ).toBe(true);
  });
  it("vòng lặp thực sự quay lại dòng điều kiện", () => {
    const r = run("for(int i=0;i<3;i++){cout<<i;}");
    expect(
      r.steps.filter((s) => s.event === "condition").map((s) => s.condition),
    ).toEqual([true, true, true, false]);
    expect(r.steps.at(-1)?.output).toBe("012");
  });
  it("snapshot độc lập và before/after hợp lệ", () => {
    const r = run("int a[]={3,1}; swap(a[0],a[1]);");
    const declared = r.steps.find((s) => s.event === "declare")!,
      swapped = r.steps.find((s) => s.event === "swap")!;
    expect(declared.variables[0].value).toEqual([3, 1]);
    expect(swapped.before[0].value).toEqual([3, 1]);
    expect(swapped.variables[0].value).toEqual([1, 3]);
    expect(
      swapped.accesses.filter((a) => a.mode === "write").map((a) => a.index),
    ).toEqual([0, 1]);
  });
  it("chuỗi, double, bool, char", () =>
    expect(
      output(
        'string s="Hi"; char c=65; double d=5.0/2; bool ok=d>2; cout<<s+"!"<<c<<d<<ok;',
      ),
    ).toBe("Hi!A2.51"));
  it("std:: và biến toàn cục zero initialized", () => {
    const r = cppAdapter.execute(
      "#include <iostream>\nint x; int main(){std::cout << x << std::endl; return 0;}",
      "",
    );
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("0\n");
  });
  for (const data of [
    "10, 2, 7, 6, 4",
    "-4, 0, -4, 7, 1",
    "1, 2, 3, 4, 5",
    "9, 9, 9, 9, 9",
  ])
    it(`bubble sort thay đổi dữ liệu ${data}`, () => {
      const e = examples[0];
      const r = cppAdapter.execute(e.code.replace("5, 3, 8, 1, 2", data), "");
      expect(r.error).toBeUndefined();
      expect(r.steps.at(-1)?.output).toBe(
        data
          .split(",")
          .map(Number)
          .sort((a, b) => a - b)
          .join(" ") + " ",
      );
    });
  it("binary search không tìm thấy", () => {
    const e = examples.find((e) => e.id === "binary")!;
    const r = cppAdapter.execute(e.code, "4");
    expect(r.error).toBeUndefined();
    expect(r.steps.at(-1)?.output).toBe("-1\n");
  });
});
describe("chẩn đoán và giới hạn an toàn", () => {
  it("từ chối Unicode char chưa được hỗ trợ", () =>
    expect(run("char c='é';").error?.message).toContain("ASCII"));
  it("báo lỗi float overflow", () =>
    expect(
      run("float x=9999999999999999999999999999999999999999.0;").error?.message,
    ).toContain("float"));
  const failures: [string, string, string?][] = [
    ["int x = ;", "Cú pháp"],
    ["vector<".repeat(9) + "int" + ">".repeat(9) + " a;", "8 lớp"],
    ["int a[2][3];", "nhiều chiều"],
    ["int a[1]={2}; cout<<a[1];", "nằm ngoài"],
    ["int x; cout<<x;", "chưa được khởi tạo"],
    ["cout<<1/0;", "chia cho 0"],
    ["int x=2147483647; x++;", "Tràn số"],
    ["int a[999999];", "Kích thước mảng"],
    ["while(true){}", "giới hạn"],
    ["while(true){int x=1;}", "giới hạn"],
    ["int x; cin>>x;", "Thiếu dữ liệu"],
    ["int x; cin>>x;", "số hợp lệ", "abc"],
    ["bool x; cin>>x;", "0 hoặc 1", "3"],
    ["break;", "vòng lặp"],
    ["int x=1; int x=2;", "đã được khai báo"],
    ['fetch("https://example.com");', "chưa được"],
    ["cout<<document;", "chưa được"],
    ["cout<<__proto__;", "chưa được"],
    ["int *p;", "không hợp lệ"],
    ["if(false){int x = ;}", "Cú pháp"],
  ];
  for (const [code, message, input] of failures)
    it(`${code.slice(0, 38)} → ${message}`, () => {
      const r = run(code, input);
      expect(r.error?.message).toContain(message);
      expect(r.error?.line).toBeGreaterThan(0);
    });
  it("giới hạn đệ quy", () => {
    const r = cppAdapter.execute(
      "int f(int n){return f(n+1);} int main(){cout<<f(0);return 0;}",
      "",
    );
    expect(r.error?.message).toContain("lời gọi hàm");
  });
  it("giới hạn mã và độ sâu parser", () => {
    expect(cppAdapter.execute(" ".repeat(30001), "").error?.message).toContain(
      "30.000",
    );
    expect(
      run("cout<<" + "(".repeat(110) + "1" + ")".repeat(110) + ";").error
        ?.message,
    ).toContain("sâu");
  });
  it("AST có các node thật", () => {
    const p = new Parser("int main(){int x=2;while(x>0)x--;return 0;}").parse();
    expect(p.functions[0].body.kind).toBe("block");
  });
});
