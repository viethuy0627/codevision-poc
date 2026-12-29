import { test, expect, type Page } from "@playwright/test";
const source = (name: string) =>
  `int main(){int ${name}=7;cout<<${name};return 0;}`;
const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Mã nguồn C++", exact: true });
async function enter(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}
async function tools(page: Page) {
  await page
    .getByRole("button", { name: "Mở bàn học và công cụ", exact: true })
    .click();
  return page.getByRole("dialog", { name: "Bàn học và công cụ" });
}
async function backup(page: Page) {
  const dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Sao lưu & duy trì" }).click();
  return dialog;
}
async function downloadJSON(page: Page) {
  const wait = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Xuất toàn bộ dữ liệu .json" })
    .click();
  const stream = await (await wait).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream!) chunks.push(Buffer.from(c));
  return JSON.parse(Buffer.concat(chunks).toString());
}
test("modal giữ focus, Escape đóng và trả focus về nút mở", async ({
  page,
}) => {
  await page.goto("./");
  const opener = page.getByRole("button", {
    name: "Mở bàn học và công cụ",
    exact: true,
  });
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Đóng", exact: true }),
  ).toBeFocused();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(i < 15 ? "Tab" : "Shift+Tab");
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
});
test("mở code đã lưu và nhập cpp đều giữ bản đang viết", async ({ page }) => {
  await page.addInitScript((code) => {
    if (!localStorage.getItem("test-seeded")) {
      localStorage.setItem("test-seeded", "1");
      localStorage.setItem(
        "cv-saved",
        JSON.stringify([
          { id: "seed", name: "Đoạn có sẵn", code, input: "", date: "today" },
        ]),
      );
    }
  }, source("savedCode"));
  await page.goto("./");
  await enter(page, source("beforeOpen"));
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog
    .locator(".saved-item")
    .filter({ has: page.getByLabel("Đổi tên Đoạn có sẵn") })
    .getByRole("button", { name: "Mở", exact: true })
    .click();
  await expect(editor(page)).toContainText("savedCode");
  await enter(page, source("beforeImport"));
  await page
    .locator('input[type="file"][accept=".cpp,.cc,.cxx,.txt"]')
    .setInputFiles({
      name: "new.cpp",
      mimeType: "text/plain",
      buffer: Buffer.from(source("importedCode")),
    });
  await expect(editor(page)).toContainText("importedCode");
  dialog = await backup(page);
  const data = await downloadJSON(page);
  const snippets = data.data["cv-saved"] as { code: string }[];
  expect(snippets.some((s) => s.code.includes("beforeOpen"))).toBe(true);
  expect(snippets.some((s) => s.code.includes("beforeImport"))).toBe(true);
  expect(
    data.history.some((s: { code: string }) => s.code.includes("beforeImport")),
  ).toBe(true);
  const revision = dialog
    .locator(".revision-card")
    .filter({ hasText: "beforeImport" })
    .first();
  await revision.getByRole("button", { name: /Khôi phục phiên bản/ }).click();
  await expect(editor(page)).toContainText("beforeImport");
});
test("dữ liệu lưu sai định dạng không làm sập app hoặc ghi đè bản gốc", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem("test-malformed")) {
      localStorage.setItem("test-malformed", "1");
      localStorage.setItem("cv-saved", "{}");
      localStorage.setItem("cv-tests", "[42]");
    }
  });
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Phục hồi dữ liệu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await page.getByRole("button", { name: "Lưu code hiện tại" }).click();
  expect(await page.evaluate(() => localStorage.getItem("cv-saved"))).toBe(
    "{}",
  );
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  const dialog = await backup(page);
  await dialog
    .getByRole("button", { name: "Cất bản gốc và đặt lại cv-saved" })
    .click();
  await expect(dialog).toContainText("Đã cất bản gốc cv-saved");
  await dialog.getByText(/Kho dữ liệu gốc đã cất/).click();
  await expect(
    dialog.getByRole("button", { name: "Xuất dữ liệu gốc cv-saved" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("quota lỗi báo chưa lưu và vẫn cho xuất code", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "cv-draft")
        throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, k, v);
    };
  });
  await page.goto("./");
  await enter(page, source("quotaDraft"));
  await expect(page.getByTestId("save-status")).toHaveText("Chưa lưu được");
  await expect(page.getByRole("alert")).toContainText("xuất .cpp/JSON");
  const wait = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Xuất mã nguồn", exact: true })
    .click();
  expect((await wait).suggestedFilename()).toBe("codevision.cpp");
});
test("hai tab giữ hai bản và yêu cầu giải quyết xung đột", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await enter(page, source("sharedStart"));
  const other = await context.newPage();
  await other.goto("./");
  await expect(editor(other)).toContainText("sharedStart");
  await enter(page, source("firstTab"));
  await expect(
    other.getByRole("region", { name: "Xung đột bản nháp" }),
  ).toBeVisible();
  await enter(other, source("secondTab"));
  await expect(editor(other)).toContainText("secondTab");
  expect(
    await other.evaluate(
      () => JSON.parse(localStorage.getItem("cv-draft")!).code,
    ),
  ).toContain("firstTab");
  await other
    .getByRole("button", { name: "Giữ bản của tôi", exact: true })
    .click();
  await expect(other.getByTestId("save-status")).toHaveText("Đã lưu cục bộ");
  await expect(
    page.getByRole("region", { name: "Xung đột bản nháp" }),
  ).toBeVisible();
  await backup(other);
  const data = await downloadJSON(other);
  expect(
    data.history.some((r: { code: string }) => r.code.includes("firstTab")),
  ).toBe(true);
  expect(data.data["cv-draft"].code).toContain("secondTab");
  await other.getByRole("button", { name: "Đóng", exact: true }).click();
  await page
    .getByRole("button", { name: "Mở bản từ tab khác", exact: true })
    .click();
  await expect(editor(page)).toContainText("secondTab");
  await other.close();
});
test("lịch sử giữ tối đa 20 phiên bản và JSON mang theo lịch sử", async ({
  page,
}) => {
  await page.goto("./");
  for (let i = 0; i < 23; i++) {
    const id = i % 2 ? "bubble" : "vector";
    await page.getByLabel("Chọn bài mẫu").selectOption(id);
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem("cv-draft")!).example,
        ),
      )
      .toBe(id);
  }
  await backup(page);
  const data = await downloadJSON(page);
  expect(data.history).toHaveLength(20);
  expect(new Set(data.history.map((r: { id: string }) => r.id)).size).toBe(20);
  await expect(page.locator(".revision-card")).toHaveCount(20);
  await expect(
    page.getByRole("region", { name: "Dung lượng và sao lưu" }),
  ).toContainText("Lần yêu cầu tải JSON gần nhất");
});
test("bài luyện lọc chủ đề, ca biên và cú pháp C++ bổ sung", async ({
  page,
}) => {
  await page.goto("./");
  let dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Lộ trình bài tập" }).click();
  await expect(dialog).toContainText("0/25 bài hoàn thành");
  await dialog.getByLabel("Lọc chủ đề bài tập").selectOption("5 · Đồ thị");
  await expect(dialog.locator(".reference-card")).toHaveCount(4);
  await dialog.getByLabel("Tìm bài tập").fill("Dijkstra");
  await expect(dialog.locator(".reference-card")).toHaveCount(1);
  await dialog
    .getByRole("button", { name: "Bắt đầu Dijkstra với min heap" })
    .click();
  dialog = await tools(page);
  await dialog
    .getByRole("button", { name: "Chấm bài Dijkstra với min heap" })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Kết quả: 0/8 ca đã chạy đạt" }),
  ).toBeVisible();
  await expect(dialog.locator(".case-result.fail").first()).toContainText(
    "Ca này kiểm tra:",
  );
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await enter(
    page,
    "using ll=long long;int main(){string s;getline(cin,s);ll mask=1LL<<40;cout<<s<<' '<<(mask>0?mask:0);return 0;}",
  );
  await page.locator("#stdin").fill("hello world\n");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText(
    "hello world 1099511627776",
  );
});
test("đồ thị zoom, kéo nút, cây cha và nhớ binding", async ({ page }, info) => {
  await page.goto("./");
  await page.getByLabel("Chọn bài mẫu").selectOption("graph-list");
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "graph · vector<vector<int>>" });
  await page.getByLabel("Chế độ hình cấu trúc").selectOption("graph");
  await page.getByLabel("Biến đánh dấu nút").selectOption("visited");
  await page.getByLabel("Mảng cha của đồ thị").selectOption("parent");
  await expect(page.locator(".parent-edge")).toHaveCount(4);
  await page.getByRole("button", { name: "Phóng to hình" }).click();
  await expect(page.getByLabel("Mức phóng hình")).toHaveText("125%");
  const node = page.locator('[data-node="0"]');
  const before = await node.getAttribute("transform");
  await node.focus();
  await page.keyboard.press("ArrowRight");
  expect(await node.getAttribute("transform")).not.toBe(before);
  await node.scrollIntoViewIfNeeded();
  const point = await node.boundingBox();
  await page.mouse.move(
    point!.x + point!.width / 2,
    point!.y + point!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    point!.x + point!.width / 2 + 25,
    point!.y + point!.height / 2 + 15,
  );
  await page.mouse.up();
  expect(await node.getAttribute("transform")).not.toBe(before);
  const svg = page.getByRole("img", { name: "Đồ thị từ danh sách kề" });
  await svg.scrollIntoViewIfNeeded();
  const box = await svg.boundingBox();
  const view = await svg.getAttribute("viewBox");
  await page.mouse.move(box!.x + 12, box!.y + box!.height - 10);
  await page.mouse.down();
  await page.mouse.move(box!.x + 35, box!.y + box!.height - 25);
  await page.mouse.up();
  expect(await svg.getAttribute("viewBox")).not.toBe(view);
  await page.getByRole("button", { name: "Đặt lại hình" }).click();
  await expect(node).toHaveAttribute("transform", before!);
  await page.screenshot({
    path: `test-results/graph-upgrade-${info.project.name}.png`,
    fullPage: true,
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await expect(page.getByLabel("Chế độ hình cấu trúc")).toHaveValue("graph");
  await expect(page.getByLabel("Mảng cha của đồ thị")).toHaveValue("parent");
});
test("đồ thị tô cạnh vừa đọc và vẽ self-loop", async ({ page }) => {
  await page.goto("./");
  await enter(
    page,
    "int main(){vector<vector<int>> graph={{0,1},{0}};int neighbor=graph[0][1];cout<<neighbor;return 0;}",
  );
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByLabel("Chế độ hình cấu trúc").selectOption("graph");
  await expect(page.locator('[data-edge="0-0"]')).toHaveAttribute("d", / C/);
  for (let i = 0; i < 6 && !(await page.locator(".active-edge").count()); i++)
    await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await expect(page.locator('[data-edge="0-1"].active-edge')).toBeAttached();
  expect(
    await page
      .locator('[data-edge="0-1"].active-edge')
      .evaluate((el) => (el as SVGPathElement).getTotalLength()),
  ).toBeGreaterThan(0);
  await expect(
    page.getByRole("img", { name: "Đồ thị từ danh sách kề" }),
  ).toBeVisible();
});
