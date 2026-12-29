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
async function finish(page: Page) {
  await expect(
    page.getByRole("button", { name: "Bước tiếp", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
}
test("vector động, capacity, lịch sử và rollback snapshot", async ({
  page,
}) => {
  await page.goto("./");
  await enter(
    page,
    "#include <vector>\nint main(){vector<int> v;v.push_back(1);v.push_back(2);v.reserve(8);cout<<v.size();return 0;}",
  );
  await expect(page.locator(".editor-diagnostics")).toHaveClass(/clean/);
  await page.getByRole("button", { name: "Chạy code" }).click();
  await finish(page);
  await expect(page.getByTestId("output")).toHaveText("2");
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page
    .locator(".history-list button")
    .filter({ hasText: "Dự trữ capacity" })
    .click();
  await expect(page.locator(".vector-capacity")).toContainText("capacity = 8");
  await expect(page.locator(".array-bar")).toHaveCount(2);
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await expect(page.locator(".vector-capacity")).toContainText("capacity = 2");
  await page
    .locator(".history-list button")
    .filter({ hasText: "Thêm 1 vào v" })
    .click();
  await expect(page.locator(".array-bar")).toHaveCount(1);
  await page
    .locator(".history-list button")
    .filter({ hasText: "Khai báo v" })
    .click();
  await expect(page.locator(".container-empty")).toContainText("size = 0");
});

test("stack, queue và heap hiển thị dữ liệu thực", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await enter(
    page,
    "#include <bits/stdc++.h>\nint main(){stack<int> s;s.push(3);s.push(8);queue<int> q;q.push(2);q.push(5);priority_queue<int> pq;pq.push(4);pq.push(9);pq.push(2);cout<<s.top()<<q.front()<<pq.top();return 0;}",
  );
  await expect(page.locator(".editor-diagnostics")).toHaveClass(/clean/);
  await page.getByRole("button", { name: "Chạy code" }).click();
  await finish(page);
  await expect(page.getByTestId("output")).toHaveText("829");
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page
    .locator(".history-list button")
    .filter({ hasText: "Thêm 2 vào pq" })
    .click();
  await expect(
    page.locator(".stack-items .adapter-cell").first(),
  ).toContainText("8");
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "q · queue<int>" });
  await expect(
    page.locator(".queue-items .adapter-cell").first(),
  ).toContainText("front");
  await expect(page.locator(".queue-items .adapter-cell").last()).toContainText(
    "5",
  );
  await page
    .getByLabel("Cấu trúc đang xem")
    .selectOption({ label: "pq · priority_queue<int>" });
  await expect(
    page.getByRole("img", { name: "Max heap pq, top = 9" }),
  ).toBeVisible();
  await expect(page.locator(".heap-node")).toHaveCount(3);
  await page.screenshot({
    path: `test-results/dsa-${info.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("tra cứu STL, bản nháp khi đổi bài và bài học 64 bit", async ({
  page,
}) => {
  await page.goto("./");
  const custom = "int main(){int myDraft=42;cout<<myDraft;return 0;}";
  await enter(page, custom);
  await page
    .getByRole("button", { name: "Tra cứu thư viện C++", exact: true })
    .click();
  await page.getByLabel("Tìm thư viện STL").fill("vector");
  await expect(
    page.getByRole("heading", { name: "vector<T>", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mở bài mẫu vector<T>", exact: true })
    .click();
  await finish(page);
  await expect(page.getByTestId("output")).toHaveText("3 9 4 \n3\n");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".saved-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Mở", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("cv-draft")!).code),
    )
    .toBe(custom);
  await page.getByLabel("Chọn bài mẫu").selectOption("prefix-sum");
  await finish(page);
  await expect(page.getByTestId("output")).toHaveText("9000000000\n");
  await expect(page.locator(".editor-diagnostics")).toHaveClass(/clean/);
});

test("const được báo đỏ trước khi chạy và long long giữ nguyên chữ số", async ({
  page,
}) => {
  await page.goto("./");
  await enter(page, "int main(){vector<int> v;v.push_bak(3);return 0;}");
  await expect(page.locator(".cm-lintRange-error")).toHaveText("push_bak");
  await enter(
    page,
    "int main(){const vector<int> v={1};v.push_back(2);return 0;}",
  );
  await expect(page.locator(".cm-lintRange-error")).not.toHaveCount(0);
  await enter(
    page,
    "int main(){long long n=9007199254740993LL;cout<<n;return 0;}",
  );
  await expect(page.locator(".editor-diagnostics")).toHaveClass(/clean/);
  await page.getByRole("button", { name: "Chạy code" }).click();
  await finish(page);
  await expect(page.getByTestId("output")).toHaveText("9007199254740993");
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page
    .locator(".history-list button")
    .filter({ hasText: "Khai báo" })
    .click();
  await page.getByRole("tab", { name: /^Biến/ }).click();
  await expect(page.locator(".value-cell")).toHaveText("9007199254740993");
});
