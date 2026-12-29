import { test, expect, type Page } from "@playwright/test";
import { updateProxy } from "./update-server";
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
async function revisions(page: Page) {
  return page.evaluate(
    async () =>
      new Promise<{ id: string; code: string }[]>((resolve, reject) => {
        const r = indexedDB.open("codevision-workspace", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("revisions", "readonly"),
            q = tx.objectStore("revisions").getAll();
          q.onsuccess = () => {
            resolve(q.result);
            db.close();
          };
          q.onerror = () => reject(q.error);
        };
        r.onerror = () => reject(r.error);
      }),
  );
}
async function seedHistory(page: Page) {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("codevision-workspace", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("revisions", "readwrite"),
            s = tx.objectStore("revisions");
          s.clear();
          for (let i = 0; i < 20; i++)
            s.put({
              id: `original-${i}`,
              createdAt: Date.now() - 100000 + i,
              code: `int main(){int old${i}=0;return 0;}`,
              input: "",
              example: "bubble",
              reason: "original",
            });
          tx.oncomplete = () => {
            db.close();
            window.dispatchEvent(new Event("cv-history"));
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        r.onerror = () => reject(r.error);
      }),
  );
}
for (const failure of ["localStorage", "IndexedDB"] as const)
  test(`khôi phục lỗi ${failure} giữ nguyên 20 phiên bản và dữ liệu`, async ({
    page,
  }) => {
    await page.addInitScript((mode) => {
      if (mode === "localStorage") {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k === "cv-theme" && v === '"light"')
            throw new DOMException("Review quota", "QuotaExceededError");
          return original.call(this, k, v);
        };
      } else {
        const original = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (value, key) {
          if (this.name === "revisions" && value?.reason === "Từ bản sao lưu")
            throw new DOMException("Review IDB quota", "QuotaExceededError");
          return key === undefined
            ? original.call(this, value)
            : original.call(this, value, key);
        };
      }
    }, failure);
    await page.goto("./");
    const dialog = await backup(page);
    await expect(dialog.locator(".revision-card").first()).toBeVisible();
    await seedHistory(page);
    await expect(dialog.locator(".revision-card")).toHaveCount(20);
    const before = await page.evaluate(() =>
      Object.fromEntries(
        [
          "cv-draft",
          "cv-saved",
          "cv-theme",
          "cv-tests",
          "cv-progress",
          "cv-active-lesson",
          "cv-views",
        ].map((k) => [k, localStorage.getItem(k)]),
      ),
    );
    const history = Array.from({ length: 20 }, (_, i) => ({
      id: `new-${i}`,
      createdAt: Date.now() + i,
      code: `int main(){int incoming${i}=0;return 0;}`,
      input: "",
      example: "bubble",
      reason: "from file",
    }));
    await dialog.getByLabel("Nhập bản sao lưu").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          format: "CodeVision",
          version: 1,
          data: { "cv-theme": "light" },
          history,
        }),
      ),
    });
    await expect(dialog.locator(".tool-message").first()).toContainText(
      failure === "localStorage" ? "Không đủ dung lượng" : "Review IDB quota",
    );
    expect((await revisions(page)).map((r) => r.id).sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `original-${i}`).sort(),
    );
    expect(
      await page.evaluate(
        (keys) =>
          Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])),
        Object.keys(before),
      ),
    ).toEqual(before);
    await dialog.getByText(/Kho dữ liệu gốc đã cất/).click();
    const wait = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: "Xuất dữ liệu gốc workspace-before-import" })
      .click();
    const download = await wait;
    expect(download.suggestedFilename()).toMatch(/\.json$/);
    const stream = await download.createReadStream(),
      chunks: Buffer[] = [];
    for await (const c of stream!) chunks.push(Buffer.from(c));
    const emergency = JSON.parse(Buffer.concat(chunks).toString());
    expect(emergency.format).toBe("CodeVision");
    expect(emergency.history.map((r: { id: string }) => r.id).sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `original-${i}`).sort(),
    );
  });
test("lịch sử và kho phục hồi sai kiểu được cách ly, không làm trắng trang", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  const dialog = await backup(page);
  await expect(dialog.locator(".revision-card").first()).toBeVisible();
  await page.evaluate(
    async () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("codevision-workspace", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction(["revisions", "recovery"], "readwrite");
          tx.objectStore("revisions").put({
            id: "broken",
            createdAt: Date.now(),
            code: 42,
            input: "",
            example: "bubble",
            reason: "bad",
          });
          tx.objectStore("recovery").put({
            id: "broken-recovery",
            createdAt: Date.now(),
            key: "bad",
            raw: 42,
            reason: "bad",
          });
          const extra: {
            id: string;
            createdAt: number;
            code: string;
            input: string;
            example: string;
            reason: string;
            extra?: unknown;
          } = {
            id: "valid-extra",
            createdAt: Date.now(),
            code: "int main(){int retained=8;return 0;}",
            input: "",
            example: "bubble",
            reason: "valid with unknown metadata",
          };
          extra.extra = extra;
          tx.objectStore("revisions").put(extra);
          tx.oncomplete = () => {
            db.close();
            window.dispatchEvent(new Event("cv-history"));
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await dialog.getByText(/Kho dữ liệu gốc đã cất/).click();
  await expect(
    dialog.getByRole("button", {
      name: /Xuất dữ liệu gốc indexeddb:revisions/,
    }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: /Xuất dữ liệu gốc indexeddb:recovery/ }),
  ).toBeVisible();
  expect(await page.locator(".app").count()).toBe(1);
  expect(errors).toEqual([]);
  const wait = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Xuất toàn bộ dữ liệu .json" })
    .click();
  const stream = await (await wait).createReadStream(),
    chunks: Buffer[] = [];
  for await (const c of stream!) chunks.push(Buffer.from(c));
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(
    exported.history.some((r: { id: string }) => r.id === "valid-extra"),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await enter(page, "int main(){cout<<7;return 0;}");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("7");
});
test("lỗi render có màn hình phục hồi và xuất dữ liệu gốc", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Date.prototype.toLocaleString = function () {
      throw Error("Review render failure");
    };
  });
  await page.goto("./");
  await backup(page);
  await expect(
    page.getByRole("heading", { name: "CodeVision cần khôi phục giao diện" }),
  ).toBeVisible();
  const wait = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Xuất dữ liệu gốc trên thiết bị" })
    .click();
  expect((await wait).suggestedFilename()).toBe(
    "codevision-emergency-storage.json",
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("cv-draft")!).code,
    ),
  ).toContain("main");
});
test("Chạy chặn lỗi trong nhánh chết và giữ đúng độ ưu tiên cout", async ({
  page,
}) => {
  await page.goto("./");
  await enter(
    page,
    'int main(){if(false){int x="hello";}cout<<"OK";return 0;}',
  );
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(page.locator(".error-message")).toContainText("string");
  await expect(page.locator(".error-message pre")).not.toContainText("OK");
  await enter(page, "int main(){cout << true ? 4 : 9;return 0;}");
  await page.getByRole("button", { name: "Chạy code" }).click();
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("1");
});
test("đồ thị trọng số chọn nguồn đích và tô đường từ trace", async ({
  page,
}, info) => {
  await page.goto("./");
  const dialog = await tools(page);
  await dialog.getByRole("tab", { name: "Đồ thị có trọng số" }).click();
  await dialog
    .getByRole("button", { name: "Mở Dijkstra và trực quan" })
    .click();
  await expect(
    page.getByRole("button", { name: "Đến bước cuối", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Đến bước cuối", exact: true })
    .click();
  await expect(page.getByTestId("output")).toHaveText("8\n0 2 1 3 4 ");
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await page.getByRole("button", { name: "Bước trước", exact: true }).click();
  await expect(page.locator(".edge-weight")).toHaveCount(6);
  await expect(page.locator(".graph-path-summary")).toContainText(
    "0 → 2 → 1 → 3 → 4",
  );
  await expect(page.locator(".path-edge")).toHaveCount(4);
  await page.getByLabel("Đích xem đường").selectOption("1");
  await expect(page.locator(".graph-path-summary")).toContainText("0 → 2 → 1");
  await expect(page.locator(".path-edge")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/weighted-graph-${info.project.name}.png`,
    fullPage: true,
  });
});
test("service worker mới chờ lưu bài, cập nhật thật và không tải lại tab khác", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(
    !process.env.PLAYWRIGHT_BASE_URL,
    "Service worker chỉ dùng trong production build.",
  );
  test.setTimeout(60000);
  const proxy = await updateProxy(baseURL!);
  let other: Page | undefined;
  try {
    await page.goto(proxy.url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await enter(
      page,
      "int main(){int updateDraft=42;cout<<updateDraft;return 0;}",
    );
    other = await context.newPage();
    await other.goto(proxy.url);
    await expect(editor(other)).toContainText("updateDraft");
    let navigations = 0;
    other.on("framenavigated", (frame) => {
      if (frame === other!.mainFrame()) navigations++;
    });
    proxy.bump();
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg!.update();
    });
    await expect(
      page.getByRole("region", { name: "Cập nhật CodeVision" }),
    ).toBeVisible({ timeout: 20000 });
    const reload = page.waitForEvent("domcontentloaded");
    await page.getByRole("button", { name: "Lưu bài và cập nhật" }).click();
    await reload;
    await expect(editor(page)).toContainText("updateDraft");
    await expect(
      other.getByRole("region", { name: "Cập nhật CodeVision" }),
    ).toBeVisible();
    expect(navigations).toBe(0);
    await expect(editor(other)).toContainText("updateDraft");
  } finally {
    await other?.close();
    await page.goto("about:blank");
    await proxy.close();
  }
});
