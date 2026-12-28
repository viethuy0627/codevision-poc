// Opt-in real GPU smoke test. Downloads ~0.9 GB; never run automatically in CI.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
const baseURL = process.env.AI_BASE_URL ?? "http://127.0.0.1:4173/";
const origin = new URL(baseURL).origin;
const context = await chromium.launchPersistentContext(
  path.resolve(".tools/ai-browser-profile"),
  {
    channel: "chromium",
    headless: true,
    viewport: { width: 1440, height: 1000 },
  },
);
const page = await context.newPage();
const remoteNonGet = [],
  inferenceRequests = [];
let inference = false;
page.on("request", (request) => {
  if (new URL(request.url()).origin !== origin) {
    if (request.method() !== "GET") remoteNonGet.push(request.method());
    if (inference) inferenceRequests.push(new URL(request.url()).origin);
  }
});
try {
  await page.goto(baseURL);
  await page.getByRole("button", { name: /Hỏi AI/ }).click();
  await page
    .getByRole("button", { name: "Tải AI miễn phí" })
    .waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Tải AI miễn phí" }).click();
  let ready = false;
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(10000);
    const failure = await page
      .locator(".ai-error")
      .textContent()
      .catch(() => null);
    const loaded = await page.locator(".ai-loaded").count();
    console.log(
      JSON.stringify({
        elapsed: (i + 1) * 10,
        loaded,
        progress: await page
          .locator(".ai-progress")
          .innerText()
          .catch(() => null),
        failure,
      }),
    );
    if (failure) throw new Error(failure);
    if (loaded) {
      ready = true;
      break;
    }
  }
  if (!ready) throw new Error("GPU model did not become ready");
  inference = true;
  await page.locator(".ai-attach input").uncheck();
  await page
    .getByRole("textbox", { name: "Câu hỏi cho AI" })
    .fill(
      "Giải thích bằng tiếng Việt: int x=5; x+=3; cout<<x; in ra số nào và vì sao? Trả lời một câu.",
    );
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await page.waitForFunction(
    () => {
      const replies = document.querySelectorAll(
        ".ai-message.assistant .ai-message-body",
      );
      return replies.length === 1 && !!replies[0].textContent?.trim();
    },
    {},
    { timeout: 180000 },
  );
  await page
    .getByRole("button", { name: "Hỏi AI", exact: true })
    .waitFor({ state: "visible", timeout: 180000 });
  const answer = await page.locator(".ai-message.assistant").last().innerText();
  console.log(
    "FIRST_ANSWER",
    answer,
    "ERROR",
    await page
      .locator(".ai-error")
      .textContent()
      .catch(() => null),
  );
  if (!answer.includes("8"))
    throw new Error("Expected explanation of output 8");
  const editor = page.getByRole("textbox", {
    name: "Mã nguồn C++",
    exact: true,
  });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(
    "int main(){int birds=37;cout<<birds;return 0;}",
  );
  await page.locator(".ai-attach input").check();
  await context.setOffline(true);
  await page
    .getByRole("textbox", { name: "Câu hỏi cho AI" })
    .fill(
      "Biến birds trong code của mình được khởi tạo bằng số nào? Chỉ trả lời một câu bằng tiếng Việt.",
    );
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await page.waitForFunction(
    () => {
      const replies = document.querySelectorAll(
        ".ai-message.assistant .ai-message-body",
      );
      return replies.length === 2 && !!replies[1].textContent?.trim();
    },
    {},
    { timeout: 180000 },
  );
  await page
    .getByRole("button", { name: "Hỏi AI", exact: true })
    .waitFor({ state: "visible", timeout: 180000 });
  const attachedAnswer = await page
    .locator(".ai-message.assistant")
    .last()
    .innerText();
  if (!attachedAnswer.includes("37"))
    throw new Error("AI did not read 37 from attached source");
  await context.setOffline(false);
  await page
    .getByRole("textbox", { name: "Câu hỏi cho AI" })
    .fill("Giải thích thật chi tiết vòng lặp for trong C++, kèm nhiều ví dụ.");
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await page.waitForFunction(
    () => {
      const last = [
        ...document.querySelectorAll(".ai-message.assistant .ai-message-body"),
      ].at(-1);
      return !!last?.textContent?.trim();
    },
    {},
    { timeout: 180000 },
  );
  await page.getByRole("button", { name: "Dừng trả lời", exact: true }).click();
  await page
    .getByRole("button", { name: "Hỏi AI", exact: true })
    .waitFor({ state: "visible", timeout: 30000 });
  if (remoteNonGet.length || inferenceRequests.length)
    throw new Error("Unexpected external network during inference");
  const result = {
    date: new Date().toISOString(),
    baseURL,
    answer,
    attachedAnswer,
    offlineInference: true,
    interruptedGeneration: true,
    inferenceRequests,
    remoteNonGet,
  };
  fs.mkdirSync("test-results", { recursive: true });
  fs.writeFileSync(
    "test-results/ai-real-result.json",
    JSON.stringify(result, null, 2),
  );
  await page.screenshot({
    path: "test-results/ai-real-preview.png",
    fullPage: true,
  });
  console.log(JSON.stringify(result, null, 2));
} finally {
  await context.close();
}
