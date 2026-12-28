import { describe, expect, it } from "vitest";
import { analyzeSource } from "../src/engine/diagnostics";
import { examples } from "../src/examples";

describe("kiểm tra tĩnh trong lúc gõ", () => {
  for (const example of examples)
    it(`không báo lỗi giả: ${example.name}`, () =>
      expect(analyzeSource(example.code)).toEqual([]));
  it("không thực thi vòng lặp, đệ quy hoặc đọc input", () => {
    const code =
      "int f(){return f();} int main(){int x;cin>>x;while(true){}return f();}";
    const started = performance.now();
    expect(analyzeSource(code)).toEqual([]);
    expect(performance.now() - started).toBeLessThan(500);
  });
  it("vị trí chính xác cho nhiều tên sai, kể cả ở nhánh không chạy", () => {
    const code =
      "int main(){\n int value=2;\n if(false){cout<<vlaue;}\n missing(1);\n return 0;\n}";
    const ds = analyzeSource(code);
    expect(ds).toHaveLength(2);
    expect(ds.map((d) => code.slice(d.from, d.to))).toEqual([
      "vlaue",
      "missing",
    ]);
    expect(ds.map((d) => d.line)).toEqual([3, 4]);
    expect(ds.every((d) => d.severity === "error")).toBe(true);
  });
  it("thiếu dấu ; gạch chân cuối dòng trước, không đổ lỗi dòng sau", () => {
    const code = "int main(){\n int x=5\n cout<<x;\n return 0;\n}";
    const [issue] = analyzeSource(code);
    expect(issue.line).toBe(2);
    expect(issue.message).toContain("Thiếu dấu ;");
    expect(code.slice(issue.from, issue.to)).toBe("5");
  });
  const errors: [string, string][] = [
    ["int main(){int x=;return 0;}", "Cú pháp"],
    ["int main(){int x=1;int x=2;return 0;}", "đã được khai báo"],
    ['int main(){int x="hello";return 0;}', "Không thể gán"],
    ["int main(){break;return 0;}", "vòng lặp"],
    ["int f(int x){return x;} int main(){cout<<f();return 0;}", "đối số"],
    ["void f(){return;} int main(){int x=f();return 0;}", "void"],
    ["int main(){int a[2];cout<<a;return 0;}", "toàn bộ mảng"],
    ["int main(){5=2;return 0;}", "Vế trái"],
    ["int main(){int x=1;cout<<x[0];return 0;}", "[]"],
    ["int main(){int a[2];cout<<a[1.5];return 0;}", "số nguyên"],
    ["int main(){double x=1.5;cout<<x%2;return 0;}", "Phép %"],
    ["int main(){int a[0];return 0;}", "Kích thước mảng"],
    ["int main(){int a[1]={1,2};return 0;}", "Danh sách khởi tạo"],
    ["int main(){int x=2;x();return 0;}", "không phải hàm"],
  ];
  for (const [code, message] of errors)
    it(message, () =>
      expect(
        analyzeSource(code).some(
          (d) => d.severity === "error" && d.message.includes(message),
        ),
      ).toBe(true),
    );
  it("cảnh báo phân biệt tính năng C++ chưa hỗ trợ với lỗi gõ", () => {
    const ds = analyzeSource("struct Item{int x;}; int main(){return 0;}");
    expect(ds).toHaveLength(1);
    expect(ds[0].severity).toBe("warning");
  });
  it("lỗi kiểu dữ liệu viết nhầm là lỗi đỏ", () =>
    expect(analyzeSource("innt main(){return 0;}")[0].severity).toBe("error"));
  it("scope sau vòng lặp và khối", () => {
    const code =
      "int main(){for(int i=0;i<2;i++){} {int x=1;} cout<<i<<x; return 0;}";
    expect(analyzeSource(code).map((d) => code.slice(d.from, d.to))).toEqual([
      "i",
      "x",
    ]);
  });
  it("hàm forward, đệ quy, shadowing, short circuit và tên trong comment/string", () => {
    expect(
      analyzeSource(
        'int main(){int x=1; {int x=2;} // unknown(abc)\ncout<<"missing";return f(x);} int f(int n){if(n<1)return 0;return f(n-1);}',
      ),
    ).toEqual([]);
  });
  it("code rỗng và vị trí EOF không vượt chiều dài", () => {
    expect(analyzeSource("")).toEqual([]);
    const code = "int main(){";
    const ds = analyzeSource(code);
    expect(ds.length).toBeGreaterThan(0);
    expect(
      ds.every((d) => d.from >= 0 && d.to <= code.length && d.from <= d.to),
    ).toBe(true);
  });
});
