import { test, expect } from "@playwright/test";
test("timeline, snapshots, console, tốc độ và khôi phục", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /Biến code/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Bước tiếp", exact: true }).click();
  await page.getByRole("button", { name: "Bước tiếp", exact: true }).click();
  await expect(page.locator(".array-bar")).toHaveCount(5);
  await page.screenshot({
    path: `test-results/preview-${testInfo.project.name}.png`,
    fullPage: true,
  });
  const value = await page.getByLabel("Timeline thực thi").inputValue();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  expect(Number(await page.getByLabel("Timeline thực thi").inputValue())).toBe(
    Number(value) - 1,
  );
  await page.getByLabel("Tốc độ thực thi").selectOption("8");
  await page.getByRole("button", { name: "Phát", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Tạm dừng", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tạm dừng", exact: true }).click();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("1 2 3 5 8 ");
  await page.getByLabel("Chọn bài mẫu").selectOption("sum");
  await page.locator("#stdin").fill("21 9");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("30\n");
  await page.reload();
  await expect(page.locator("#stdin")).toHaveValue("21 9");
  await expect(page.getByLabel("Chọn bài mẫu")).toHaveValue("sum");
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("lưu, đổi tên, mở, xóa, thư viện và theme", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await page.getByLabel("Tên đoạn code").fill("Bài của tôi");
  await page.getByRole("button", { name: "Lưu code hiện tại" }).click();
  await expect(page.getByLabel("Đổi tên Bài của tôi")).toBeVisible();
  await page.getByLabel("Đổi tên Bài của tôi").fill("Code mới");
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByLabel("Đổi tên Code mới")).toBeVisible();
  await page.getByRole("button", { name: "Xóa Code mới", exact: true }).click();
  await expect(page.getByText("Chưa có đoạn code nào được lưu.")).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page
    .getByRole("button", { name: "Đổi giao diện", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Hướng dẫn" }).click();
  await expect(page.getByRole("dialog")).toContainText("C++ được hỗ trợ");
});
test("sửa mã, báo lỗi thật, reset và worker riêng tư", async ({ page }) => {
  const origin = new URL(
    process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5173",
  ).origin;
  const outside: string[] = [];
  page.on("request", (req) => {
    if (!req.url().startsWith(origin)) outside.push(req.url());
  });
  await page.goto("./");
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(
    "int main(){ int a[1]={2}; cout << a[3]; return 0; }",
  );
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(page.getByRole("alert")).toContainText("nằm ngoài mảng");
  await expect(page.locator(".cv-error-line")).toHaveCount(1);
  await page.getByLabel("Chọn bài mẫu").selectOption("factorial");
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toContainText("120");
  await page.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await expect(page.getByLabel("Timeline thực thi")).toHaveValue("0");
  expect(outside).toEqual([]);
});

test("import/export, thư viện, lỗi vòng lặp và phục hồi", async ({ page }) => {
  await page.goto("./");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "custom.cpp",
      mimeType: "text/plain",
      buffer: Buffer.from(
        'int main(){int a[]={10,2,7,6,4};for(int i=0;i<5;i++){cout<<a[i]<<" ";}return 0;}',
      ),
    });
  await expect(page.locator(".cm-content")).toContainText("10,2,7,6,4");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("10 2 7 6 4 ");
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Xuất mã nguồn", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe("codevision.cpp");
  await page
    .getByRole("button", { name: "Xem mô tả bài mẫu", exact: true })
    .click();
  await page.getByLabel("Tìm bài mẫu").fill("Giai thừa");
  await page.locator(".example-card").click();
  await expect(page.getByLabel("Chọn bài mẫu")).toHaveValue("factorial");
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("int main(){while(true){}return 0;}");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(page.getByRole("alert")).toContainText("giới hạn");
  await page.getByRole("button", { name: "Dừng", exact: true }).click();
  await page.getByLabel("Chọn bài mẫu").selectOption("sum");
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
});

test("offline sau khi tài nguyên production được cache", async ({
  page,
  context,
}) => {
  test.skip(
    !process.env.PLAYWRIGHT_BASE_URL,
    "Service worker chỉ dùng trong production build.",
  );
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBeTruthy();
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Biến code/ }),
    ).toBeVisible();
    await page.getByLabel("Chọn bài mẫu").selectOption("sum");
    await expect(
      page.getByRole("button", { name: "Bước tiếp", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Đến bước cuối", exact: true })
      .click();
    await expect(page.getByTestId("output")).toHaveText("20\n");
  } finally {
    await context.setOffline(false);
  }
});
