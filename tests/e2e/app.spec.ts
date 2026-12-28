import { test, expect } from "@playwright/test";
test("khung AI miễn phí mở mà chưa tải mô hình hay gửi code", async ({
  page,
}) => {
  const remote: string[] = [];
  const origin = new URL(
    process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5173",
  ).origin;
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== origin) remote.push(r.url());
  });
  await page.goto("./");
  await page.getByRole("button", { name: /Hỏi AI/ }).click();
  const panel = page.getByRole("complementary", { name: "Trợ lý AI về code" });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Không API key");
  await expect(panel).toContainText("Code không gửi ra ngoài");
  await panel
    .getByRole("button", { name: "Code của mình đang sai ở đâu?" })
    .click();
  await expect(
    panel.getByRole("textbox", { name: "Câu hỏi cho AI" }),
  ).toHaveValue("Code của mình đang sai ở đâu?");
  await expect(
    panel.getByRole("button", { name: "Hỏi AI", exact: true }),
  ).toBeDisabled();
  expect(remote).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await panel.getByRole("button", { name: "Đóng trợ lý AI" }).click();
  await expect(panel).not.toBeVisible();
});
test("AI không có WebGPU báo rõ và không cản trở C++", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", {
      get: () => undefined,
      configurable: true,
    }),
  );
  await page.goto("./");
  await page.getByRole("button", { name: /Hỏi AI/ }).click();
  const panel = page.getByRole("complementary", { name: "Trợ lý AI về code" });
  await expect(panel).toContainText("chưa hỗ trợ AI cục bộ");
  await expect(
    panel.getByRole("button", { name: "Tải AI miễn phí" }),
  ).toHaveCount(0);
  await panel.getByRole("button", { name: "Đóng trợ lý AI" }).click();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("1 2 3 5 8 ");
});
test("Tab/Shift+Tab, thụt lề khi Enter và màu editor theo VS Code", async ({
  page,
}, testInfo) => {
  await page.goto("./");
  const editor = page.getByRole("textbox", {
    name: "Mã nguồn C++",
    exact: true,
  });
  const draft = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("cv-draft")!).code as string,
    );
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("int main() {\n    int value = 1;");
  const before = await draft(),
    last = before.split("\n").at(-1)!;
  await page.keyboard.press("Tab");
  await expect(editor).toBeFocused();
  await expect.poll(draft).toBe(before + " ".repeat(4 - (last.length % 4)));
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await draft()).split("\n").at(-1))
    .toBe("    ");
  await page.keyboard.press("Tab");
  await expect
    .poll(async () => (await draft()).split("\n").at(-1))
    .toBe("        ");
  await page.keyboard.press("Shift+Tab");
  await expect
    .poll(async () => (await draft()).split("\n").at(-1))
    .toBe("    ");
  const text = await draft();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Tab");
  await expect.poll(draft).toBe(
    text
      .split("\n")
      .map((line) => "    " + line)
      .join("\n"),
  );
  await page.keyboard.press("Shift+Tab");
  await expect.poll(draft).toBe(text);
  await expect(page.locator(".code-pane")).toHaveCSS(
    "background-color",
    "rgb(31, 31, 31)",
  );
  await expect(page.locator(".cv-token-keyword").first()).toHaveCSS(
    "color",
    "rgb(86, 156, 214)",
  );
  await expect(page.locator(".cm-scroller")).toHaveCSS(
    "font-size",
    testInfo.project.name === "mobile" ? "14px" : "16px",
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(editor).not.toBeFocused();
});

test("gạch đỏ và thông báo khi đang nhập, tự hết lỗi khi sửa", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  const editor = page.getByRole("textbox", {
    name: "Mã nguồn C++",
    exact: true,
  });
  const replace = async (code: string) => {
    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText(code);
  };
  await replace("int main(){ int x = ; return 0; }");
  await expect(page.locator(".cm-lintRange-error")).not.toHaveCount(0);
  await expect(page.locator(".editor-diagnostics")).toContainText("Cú pháp");
  await expect(page.locator(".cm-lintRange-error").first()).toHaveCSS(
    "text-decoration-color",
    "rgb(241, 76, 76)",
  );
  await page.locator(".cm-lintRange-error").first().hover();
  await expect(page.locator(".cm-tooltip-lint")).toContainText("Cú pháp");
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeDisabled();
  await replace("int main(){ int total=0; totla=3; missing(1); return 0; }");
  await expect
    .poll(() => page.locator(".cm-lintRange-error").allTextContents())
    .toEqual(["totla", "missing"]);
  await page
    .getByRole("button", { name: "Xem lỗi trong code", exact: true })
    .click();
  await expect(page.locator(".cm-panel-lint")).toContainText(
    "chưa được khai báo",
  );
  await replace("int main(){ int total=0; total=3; cout<<total; return 0; }");
  await expect(page.locator(".cm-lintRange-error")).toHaveCount(0);
  await expect(page.locator(".editor-diagnostics")).toContainText(
    "Kiểm tra trực tiếp",
  );
  await replace("int main(){int x;cin>>x;while(true){}return 0;}");
  await expect(page.locator(".editor-diagnostics")).toHaveClass(/clean/);
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeDisabled();
  await replace("struct Item{int x;}; int main(){return 0;}");
  await expect(page.locator(".cm-lintRange-warning")).not.toHaveCount(0);
  await expect(page.locator(".cm-lintRange-error")).toHaveCount(0);
  await page.getByLabel("Chọn bài mẫu").selectOption("bubble");
  await expect(page.locator(".cm-lintRange-warning")).toHaveCount(0);
  expect(errors).toEqual([]);
});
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
  await page.locator("input[type=file]").setInputFiles({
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
