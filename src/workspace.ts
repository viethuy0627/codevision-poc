import {
  keepRecovery,
  revisionHistory,
  recoveryHistory,
  restoreWithHistory,
  type Revision,
} from "./archive";
import { isRevision } from "./archive-schema";
export interface TestCase {
  id: string;
  name: string;
  input: string;
  expected: string;
  note?: string;
}
export interface LessonProgress {
  completed: boolean;
  attempts: number;
  lastRun: string;
}
export const storageKeys = [
  "cv-draft",
  "cv-saved",
  "cv-theme",
  "cv-tests",
  "cv-progress",
  "cv-active-lesson",
  "cv-views",
] as const;
export function readLocal<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    const value = JSON.parse(raw ?? "null");
    if (
      value != null &&
      storageKeys.includes(key as (typeof storageKeys)[number])
    )
      validateBackup({
        format: "CodeVision",
        version: 1,
        data: { [key]: value },
      });
    return value ?? fallback;
  } catch (error) {
    if (raw !== null)
      reportStorageIssue(
        key,
        raw,
        error instanceof Error ? error.message : "Dữ liệu không hợp lệ.",
      );
    return fallback;
  }
}
export function writeLocal(key: string, value: unknown) {
  if (storageIssues.has(key)) return false;
  try {
    if (storageKeys.includes(key as (typeof storageKeys)[number]))
      validateBackup({
        format: "CodeVision",
        version: 1,
        data: { [key]: value },
      });
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export interface StorageIssue {
  key: string;
  raw: string;
  reason: string;
}
const storageIssues = new Map<string, StorageIssue>();
function reportStorageIssue(key: string, raw: string, reason: string) {
  if (storageIssues.get(key)?.raw === raw) return;
  storageIssues.set(key, { key, raw, reason });
  void keepRecovery({ key, raw, reason }).catch(() => {});
  if (typeof window !== "undefined")
    queueMicrotask(() => window.dispatchEvent(new Event("cv-storage-issue")));
}
export function getStorageIssues() {
  return [...storageIssues.values()];
}
export async function resetStoredKey(key: string) {
  const issue = storageIssues.get(key);
  if (!issue) return;
  await keepRecovery(issue);
  if (localStorage.getItem(key) === issue.raw) localStorage.removeItem(key);
  storageIssues.delete(key);
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("cv-storage-issue"));
}
export interface Draft {
  code: string;
  input: string;
  example: string;
  revision?: string;
  writer?: string;
  updatedAt?: number;
}
export type DraftWrite =
  | { ok: true; draft: Draft }
  | { ok: false; kind: "conflict"; draft: Draft }
  | { ok: false; kind: "storage" };
export function persistDraft(
  draft: Draft,
  writer: string,
  expected: string,
): DraftWrite {
  const latest = readLocal<Draft | null>("cv-draft", null);
  if (storageIssues.has("cv-draft")) return { ok: false, kind: "storage" };
  if (
    latest &&
    latest.code === draft.code &&
    latest.input === draft.input &&
    latest.example === draft.example
  )
    return { ok: true, draft: latest };
  if (latest && (latest.revision ?? "legacy") !== expected)
    return { ok: false, kind: "conflict", draft: latest };
  const next = {
    ...draft,
    writer,
    revision: crypto.randomUUID(),
    updatedAt: Date.now(),
  };
  return writeLocal("cv-draft", next)
    ? { ok: true, draft: next }
    : { ok: false, kind: "storage" };
}
export function normalizeOutput(value: string, whitespace: boolean) {
  return whitespace
    ? value.trim().split(/\s+/).filter(Boolean).join(" ")
    : value.replace(/\r\n/g, "\n");
}
export function outputDifference(expected: string, actual: string) {
  const a = expected.replace(/\r\n/g, "\n"),
    b = actual.replace(/\r\n/g, "\n");
  let offset = 0;
  while (offset < Math.min(a.length, b.length) && a[offset] === b[offset])
    offset++;
  const prefix = a.slice(0, offset);
  return {
    offset,
    line: prefix.split("\n").length,
    column: prefix.length - (prefix.lastIndexOf("\n") + 1) + 1,
  };
}
export interface Backup {
  format: "CodeVision";
  version: 1;
  createdAt: string;
  data: Record<string, unknown>;
  history?: Revision[];
}
export function makeBackup(): Backup {
  return {
    format: "CodeVision",
    version: 1,
    createdAt: new Date().toISOString(),
    data: Object.fromEntries(storageKeys.map((k) => [k, readLocal(k, null)])),
  };
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const bounded = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length <= max;
export function validateBackup(raw: unknown): Backup {
  if (
    !record(raw) ||
    raw.format !== "CodeVision" ||
    raw.version !== 1 ||
    !record(raw.data)
  )
    throw Error("Tệp không phải bản sao lưu CodeVision phiên bản 1.");
  const d = raw.data;
  if (d["cv-draft"] !== null && d["cv-draft"] !== undefined) {
    const v = d["cv-draft"];
    if (
      !record(v) ||
      !bounded(v.code, 1000000) ||
      !bounded(v.input, 1000000) ||
      !bounded(v.example, 80) ||
      (v.revision !== undefined && !bounded(v.revision, 100)) ||
      (v.writer !== undefined && !bounded(v.writer, 100)) ||
      (v.updatedAt !== undefined &&
        (typeof v.updatedAt !== "number" ||
          !Number.isFinite(v.updatedAt) ||
          v.updatedAt < 0))
    )
      throw Error("Bản nháp trong tệp không hợp lệ.");
  }
  if (d["cv-saved"] !== null && d["cv-saved"] !== undefined) {
    const xs = d["cv-saved"];
    if (
      !Array.isArray(xs) ||
      xs.length > 2000 ||
      xs.some(
        (v) =>
          !record(v) ||
          !bounded(v.id, 100) ||
          !bounded(v.name, 100) ||
          !bounded(v.code, 1000000) ||
          !bounded(v.input, 1000000) ||
          !bounded(v.date, 100),
      )
    )
      throw Error("Danh sách code đã lưu không hợp lệ.");
  }
  if (d["cv-tests"] !== null && d["cv-tests"] !== undefined) {
    const xs = d["cv-tests"];
    if (
      !Array.isArray(xs) ||
      xs.length > 10 ||
      xs.some(
        (v) =>
          !record(v) ||
          !bounded(v.id, 100) ||
          !bounded(v.name, 100) ||
          !bounded(v.input, 8000) ||
          !bounded(v.expected, 10000) ||
          (v.note !== undefined && !bounded(v.note, 500)),
      )
    )
      throw Error("Bộ test trong tệp không hợp lệ.");
  }
  if (d["cv-progress"] !== null && d["cv-progress"] !== undefined) {
    const xs = d["cv-progress"];
    if (
      !record(xs) ||
      Object.keys(xs).length > 200 ||
      Object.values(xs).some(
        (v) =>
          !record(v) ||
          typeof v.completed !== "boolean" ||
          !Number.isInteger(v.attempts) ||
          Number(v.attempts) < 0 ||
          Number(v.attempts) > 1000000 ||
          !bounded(v.lastRun, 100),
      )
    )
      throw Error("Tiến độ trong tệp không hợp lệ.");
  }
  if (
    d["cv-theme"] != null &&
    !["light", "dark"].includes(String(d["cv-theme"]))
  )
    throw Error("Theme trong tệp không hợp lệ.");
  if (d["cv-active-lesson"] != null && !bounded(d["cv-active-lesson"], 100))
    throw Error("Bài đang luyện không hợp lệ.");
  if (d["cv-views"] != null) {
    const views = d["cv-views"];
    if (
      !record(views) ||
      Object.keys(views).length > 20 ||
      Object.entries(views).some(
        ([key, v]) =>
          key.length > 240 ||
          !record(v) ||
          !["data", "graph", "list", "tree"].includes(String(v.mode)) ||
          ["link", "right", "root", "visited", "parent"].some(
            (k) => !bounded(v[k], 100),
          ) ||
          ["distance", "source", "target"].some(
            (k) => v[k] !== undefined && !bounded(v[k], 100),
          ),
      )
    )
      throw Error("Thiết lập hình cấu trúc không hợp lệ.");
  }
  return {
    format: "CodeVision",
    version: 1,
    createdAt: bounded(raw.createdAt, 100) ? raw.createdAt : "",
    data: Object.fromEntries(
      storageKeys.filter((k) => d[k] != null).map((k) => [k, d[k]]),
    ),
  };
}
export function restoreBackup(raw: unknown) {
  const backup = validateBackup(raw),
    before = Object.fromEntries(
      storageKeys.map((k) => [k, localStorage.getItem(k)]),
    );
  if (getStorageIssues().some((x) => x.key in backup.data))
    throw Error(
      "Hãy cất/đặt lại mục dữ liệu lỗi trong phần Phục hồi trước khi nhập bản sao lưu.",
    );
  const imported = (backup.data["cv-saved"] ?? []) as {
    id: string;
    name: string;
    code: string;
    input: string;
    date: string;
  }[];
  const existing = readLocal<typeof imported>("cv-saved", []),
    draft = readLocal<{ code: string; input: string } | null>("cv-draft", null);
  const saved = [...imported, ...existing].filter(
    (v, i, a) =>
      a.findIndex((x) => x.code === v.code && x.input === v.input) === i,
  );
  if (
    draft?.code &&
    !saved.some((s) => s.code === draft.code && s.input === draft.input)
  )
    saved.push({
      id: crypto.randomUUID(),
      name: "Bản nháp trước khi khôi phục",
      ...draft,
      date: new Date().toLocaleString("vi-VN"),
    });
  if (saved.length > 2000)
    throw Error("Quá 2.000 bản code sau khi gộp; hãy xuất và dọn bớt trước.");
  const ids = new Set<string>();
  for (const snippet of saved) {
    if (ids.has(snippet.id)) snippet.id = crypto.randomUUID();
    ids.add(snippet.id);
  }
  backup.data["cv-saved"] = saved;
  backup.data["cv-progress"] = {
    ...readLocal("cv-progress", {}),
    ...(backup.data["cv-progress"] as object),
  };
  try {
    for (const key of storageKeys)
      if (key in backup.data)
        localStorage.setItem(key, JSON.stringify(backup.data[key]));
  } catch {
    for (const key of storageKeys) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* Storage may have been disabled. */
      }
    }
    for (const key of storageKeys) {
      try {
        if (before[key] === null) localStorage.removeItem(key);
        else localStorage.setItem(key, before[key]!);
      } catch {
        /* Preserve as much original state as storage permits. */
      }
    }
    throw Error(
      "Không đủ dung lượng khôi phục. Dữ liệu gốc đã được giữ lại khi có thể.",
    );
  }
}
export async function exportWorkspace() {
  const backup = makeBackup();
  try {
    backup.history = await revisionHistory();
  } catch {
    /* The current workspace remains exportable if IndexedDB is unavailable. */
  }
  return backup;
}
export async function importWorkspace(raw: unknown) {
  const backup = validateBackup(raw);
  let history: Revision[] = [];
  if (record(raw) && raw.history !== undefined) {
    if (
      !Array.isArray(raw.history) ||
      raw.history.length > 20 ||
      raw.history.some((r) => !isRevision(r))
    )
      throw Error("Lịch sử trong bản sao lưu không hợp lệ.");
    history = raw.history as unknown as Revision[];
  }
  if (getStorageIssues().length)
    throw Error(
      "Hãy cất/đặt lại mục dữ liệu lỗi trong Phục hồi trước khi nhập bản sao lưu.",
    );
  const oldHistory = await revisionHistory();
  const before = Object.fromEntries(
    storageKeys.map((k) => [k, localStorage.getItem(k)]),
  );
  const current = readLocal<Draft | null>("cv-draft", null),
    snapshot = { ...makeBackup(), history: oldHistory };
  if (getStorageIssues().length)
    throw Error("Dữ liệu hiện tại cần phục hồi trước khi nhập bản sao lưu.");
  await keepRecovery({
    key: "workspace-before-import",
    raw: JSON.stringify(snapshot),
    reason:
      "Bản sao trước khi nhập JSON; dùng khi quá trình khôi phục bị gián đoạn.",
  });
  const rollback = () => {
    const changed = storageKeys.filter(
      (k) => localStorage.getItem(k) !== before[k],
    );
    for (const k of changed) localStorage.removeItem(k);
    for (const k of changed)
      if (before[k] !== null) localStorage.setItem(k, before[k]!);
  };
  await restoreWithHistory(
    history,
    current,
    () => restoreBackup(backup),
    rollback,
  );
}
export { revisionHistory, recoveryHistory };
