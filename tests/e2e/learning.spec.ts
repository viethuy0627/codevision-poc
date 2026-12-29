import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page, code: string) {
  const editor = page.getByRole("textbox", {
    name: "Mã nguồn C++",
    exact: true,
  });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}
async function tools(page: Page) {
  await page
    .getByRole("button", { name: "Mở bàn học và công cụ", exact: true })
    .click();
  return page.getByRole("dialog", { name: "Bàn học và công cụ" });
}
async function last(page: Page) {
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
}
async function inspectFinal(page: Page, id: string) {
  await page.getByLabel("Chọn bài mẫu").selectOption(id);
  await last(page);
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
}
test("bộ test nhiều input và diff output thật", async ({ page }) => {
  await page.goto("./");
  await enter(page, "int main(){int a,b;cin>>a>>b;cout<<a+b;return 0;}");
  const dialog = await tools(page);
  await dialog.getByLabel("Input test 1").fill("2 3");
  await dialog.getByLabel("Output mong đợi test 1").fill("5");
  await dialog.getByRole("button", { name: "Thêm test case" }).click();
  await dialog.getByLabel("Input test 2").fill("7 8");
  await dialog.getByLabel("Output mong đợi test 2").fill("14");
  await dialog.getByRole("button", { name: "Chạy tất cả test" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Kết quả: 1/2 ca đã chạy đạt" }),
  ).toBeVisible();
  await expect(dialog.locator(".case-result.pass")).toHaveCount(1);
  await expect(dialog.locator(".case-result.fail")).toContainText(
    "Khác biệt đầu tiên",
  );
  await dialog
    .locator(".case-result.fail")
    .getByRole("button", { name: "Xem trực quan ca này" })
    .click();
  await last(page);
  await expect(page.getByTestId("output")).toHaveText("15");
  await expect(page.locator("#stdin")).toHaveValue("7 8");
});
test("dừng bộ test và tiếp tục dùng editor", async ({ page }) => {
  await page.goto("./");
  await enter(page, "int main(){int n=0;while(true){n++;}return 0;}");
  const dialog = await tools(page);
  for (let i = 1; i < 10; i++)
    await dialog.getByRole("button", { name: "Thêm test case" }).click();
  await dialog.getByRole("button", { name: "Chạy tất cả test" }).click();
  await dialog.getByRole("button", { name: "Dừng kiểm thử" }).click();
  await expect(dialog).toContainText(
    "Đã dừng. Những ca chưa chạy chưa có kết quả.",
  );
  await expect(
    dialog.getByRole("button", { name: "Chạy tất cả test" }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await enter(page, "int main(){cout<<7;return 0;}");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await last(page);
  await expect(page.getByTestId("output")).toHaveText("7");
});
test("bài tập, gợi ý, chấm ca chuẩn và tiến độ qua reload", async ({
  page,
}) => {
  await page.goto("./");
  let dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Lộ trình bài tập" }).click();
  const lesson = dialog.locator(".reference-card").filter({
    has: page.getByRole("heading", { name: "Tính tổng hai số", exact: true }),
  });
  await lesson.getByRole("button", { name: "Gợi ý 1/3" }).click();
  await expect(lesson).toContainText("cin đọc dữ liệu");
  await lesson
    .getByRole("button", { name: "Bắt đầu Tính tổng hai số" })
    .click();
  await enter(
    page,
    "int main(){long long a,b;cin>>a>>b;cout<<a+b<<endl;return 0;}",
  );
  dialog = await tools(page);
  await dialog
    .getByRole("button", { name: "Chấm bài Tính tổng hai số" })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Kết quả: 3/3 ca đã chạy đạt" }),
  ).toBeVisible();
  await page.reload();
  dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Lộ trình bài tập" }).click();
  await expect(
    dialog.getByRole("heading", { name: "✓ Tính tổng hai số" }),
  ).toBeVisible();
  await expect(dialog).toContainText("1/25 bài hoàn thành");
});
test("so sánh thuật toán bằng chương trình C++ và số đếm", async ({
  page,
}, info) => {
  await page.goto("./");
  const dialog = await tools(page);
  await dialog.getByRole("tab", { name: "So sánh thuật toán" }).click();
  await dialog.getByLabel("Dữ liệu so sánh").fill("5 3 1 2");
  await dialog.getByRole("button", { name: "So sánh cùng dữ liệu" }).click();
  await expect(dialog.locator(".comparison-grid .reference-card")).toHaveCount(
    2,
  );
  for (const result of await dialog
    .locator(".comparison-grid .reference-card")
    .all()) {
    await expect(result).toContainText("1 2 3 5");
    await expect(result).toContainText("lần ghi vào a");
  }
  await page.screenshot({
    path: `test-results/learning-${info.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("debug, breakpoint, theo dõi biến và dự đoán từ trace", async ({
  page,
}) => {
  await page.goto("./");
  await enter(
    page,
    "int twice(int x){\n int y=x*2;\n return y;\n}\nint main(){\n int a=2;\n a=twice(a);\n cout<<a;\n return 0;\n}",
  );
  await page.getByRole("button", { name: "Chạy code" }).click();
  await last(page);
  await page.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await page.locator(".debug-tools > summary").click();
  const editor = page.getByRole("textbox", {
    name: "Mã nguồn C++",
    exact: true,
  });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
  await page.getByRole("button", { name: "Đặt/bỏ điểm dừng dòng 7" }).click();
  await expect(page.locator(".breakpoint-dot:visible")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Tới điểm dừng", exact: true })
    .click();
  await expect(page.locator(".cv-executing-line")).toContainText("a=twice(a)");
  await page.getByRole("button", { name: "Thoát hàm", exact: true }).click();
  await page.getByLabel("Dòng muốn đến").fill("6");
  await page
    .getByRole("button", { name: "Chạy tới dòng", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "a", exact: true }).check();
  await expect(page.locator(".watch-values")).toContainText("main: 2");
  await page
    .getByRole("checkbox", { name: "Đoán giá trị ở bước thay đổi tiếp theo" })
    .check();
  await page.getByLabel("Giá trị dự đoán").fill("4");
  await page.getByRole("button", { name: "Kiểm tra dự đoán" }).click();
  await expect(page.locator(".prediction-box")).toContainText("Chính xác!");
  await page.getByRole("button", { name: "Xem bước này", exact: true }).click();
  await expect(page.locator(".watch-values")).toContainText("main: 4");
});
test("hình graph, linked list và BST lấy từ biến thật", async ({
  page,
}, info) => {
  await page.goto("./");
  await inspectFinal(page, "graph-list");
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "graph · vector<vector<int>>" });
  await page.getByLabel("Chế độ hình cấu trúc").selectOption("graph");
  await page.getByLabel("Biến đánh dấu nút").selectOption("visited");
  await expect(
    page.getByRole("img", { name: "Đồ thị từ danh sách kề" }),
  ).toBeVisible();
  await expect(page.locator(".diagram-node.visited")).toHaveCount(5);
  await page.screenshot({
    path: `test-results/graph-${info.project.name}.png`,
    fullPage: true,
  });
  await inspectFinal(page, "linked-index");
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "values · vector<int>" });
  await page.getByLabel("Chế độ hình cấu trúc").selectOption("list");
  await expect(
    page.getByRole("img", { name: "Linked list theo chỉ số" }),
  ).toBeVisible();
  await expect(page.locator(".diagram-node")).toHaveCount(4);
  await inspectFinal(page, "bst-index");
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "values · vector<int>" });
  await page.getByLabel("Chế độ hình cấu trúc").selectOption("tree");
  await expect(
    page.getByRole("img", { name: "Cây liên kết theo chỉ số" }),
  ).toBeVisible();
  await expect(page.locator(".diagram-node")).toHaveCount(7);
});
test("gợi ý STL và sao lưu/khôi phục giữ bản nháp đang có", async ({
  page,
}) => {
  await page.goto("./");
  await enter(page, "int main(){vector<int> values;values.pu");
  await page.keyboard.press("Control+Space");
  await expect(page.getByRole("option", { name: /push_back/ })).toBeVisible();
  await page.keyboard.press("Escape");
  const original = "int main(){int backupValue=21;cout<<backupValue;return 0;}";
  await enter(page, original);
  let dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Sao lưu & duy trì" }).click();
  const downloadPromise = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Xuất toàn bộ dữ liệu .json" })
    .click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const backup = Buffer.concat(chunks);
  expect(JSON.parse(backup.toString()).data["cv-draft"].code).toBe(original);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await enter(page, "int main(){int preserved=42;return 0;}");
  dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Sao lưu & duy trì" }).click();
  const reloaded = page.waitForEvent("domcontentloaded");
  await dialog.getByLabel("Nhập bản sao lưu").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: backup,
  });
  await reloaded;
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("cv-draft")!).code),
    )
    .toBe(original);
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("cv-saved")!).some(
          (s: { code: string }) => s.code.includes("preserved"),
        ),
      ),
    )
    .toBe(true);
});
