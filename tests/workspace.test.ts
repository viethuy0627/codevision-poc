import { afterEach, beforeEach, expect, it, vi } from "vitest";
beforeEach(() => {
  vi.resetModules();
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());
it("validates startup data and keeps malformed raw data untouched", async () => {
  const { readLocal, writeLocal, getStorageIssues } =
    await import("../src/workspace");
  localStorage.setItem("cv-saved", "{}");
  expect(readLocal("cv-saved", [])).toEqual([]);
  expect(getStorageIssues()).toMatchObject([{ key: "cv-saved", raw: "{}" }]);
  expect(writeLocal("cv-saved", [])).toBe(false);
  expect(localStorage.getItem("cv-saved")).toBe("{}");
  localStorage.setItem("cv-progress", '{"lesson":{"completed":"yes"}}');
  expect(readLocal("cv-progress", {})).toEqual({});
});
it("detects a stale tab instead of overwriting its newer draft", async () => {
  const { persistDraft } = await import("../src/workspace");
  const a = { code: "int main(){return 0;}", input: "", example: "bubble" };
  const first = persistDraft(a, "tab-a", "legacy");
  expect(first.ok).toBe(true);
  if (!first.ok) return;
  const second = persistDraft(
    { ...a, code: a.code + "//b" },
    "tab-b",
    first.draft.revision!,
  );
  expect(second.ok).toBe(true);
  if (!second.ok) return;
  const stale = persistDraft(
    { ...a, code: a.code + "//a" },
    "tab-a",
    first.draft.revision!,
  );
  expect(stale).toEqual({ ok: false, kind: "conflict", draft: second.draft });
  expect(JSON.parse(localStorage.getItem("cv-draft")!).code).toContain("//b");
});
it("migrates an old draft lazily and adopts identical current data", async () => {
  const { persistDraft } = await import("../src/workspace");
  const old = { code: "old", input: "", example: "bubble" };
  localStorage.setItem("cv-draft", JSON.stringify(old));
  expect(persistDraft(old, "a", "legacy")).toEqual({ ok: true, draft: old });
  const result = persistDraft({ ...old, code: "new" }, "a", "legacy");
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.draft.revision).toBeTruthy();
    expect(result.draft.writer).toBe("a");
    expect(persistDraft({ ...old, code: "new" }, "b", "stale")).toEqual(result);
  }
});
it("reports blocked storage and invalid draft metadata", async () => {
  const { persistDraft, readLocal } = await import("../src/workspace");
  localStorage.setItem(
    "cv-draft",
    JSON.stringify({ code: "a", input: "", example: "b", revision: 42 }),
  );
  expect(readLocal("cv-draft", null)).toBeNull();
  expect(
    persistDraft({ code: "new", input: "", example: "b" }, "a", "legacy"),
  ).toEqual({ ok: false, kind: "storage" });
});
it("rejects invalid history before importing or changing workspace", async () => {
  const { importWorkspace } = await import("../src/workspace");
  localStorage.setItem("cv-theme", '"dark"');
  await expect(
    importWorkspace({
      format: "CodeVision",
      version: 1,
      data: { "cv-theme": "light" },
      history: [{ code: 42 }],
    }),
  ).rejects.toThrow(/Lịch sử/);
  expect(localStorage.getItem("cv-theme")).toBe('"dark"');
});
it("validates graph bindings and exports only known fields", async () => {
  const { validateBackup } = await import("../src/workspace");
  expect(() =>
    validateBackup({
      format: "CodeVision",
      version: 1,
      data: { "cv-views": { graph: { mode: "execute" } } },
    }),
  ).toThrow(/hình/);
  expect(
    validateBackup({
      format: "CodeVision",
      version: 1,
      data: { "cv-views": {}, token: "secret" },
    }).data,
  ).toEqual({ "cv-views": {} });
});
it("rejects invalid writes before they can corrupt startup data", async () => {
  const { writeLocal } = await import("../src/workspace");
  expect(writeLocal("cv-saved", {})).toBe(false);
  expect(localStorage.getItem("cv-saved")).toBeNull();
  expect(
    writeLocal("cv-tests", [
      { id: "a", name: "b", input: "", expected: "", note: {} },
    ]),
  ).toBe(false);
});
