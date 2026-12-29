import {
  isRevision,
  isRecovery,
  serializeDamaged,
  type Revision,
  type RecoveryRecord,
} from "./archive-schema";
export type { Revision, RecoveryRecord } from "./archive-schema";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!globalThis.indexedDB)
    return Promise.reject(
      Error("Trình duyệt không cho phép lịch sử IndexedDB."),
    );
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("codevision-workspace", 1);
      request.onupgradeneeded = () => {
        for (const name of ["revisions", "recovery"])
          if (!request.result.objectStoreNames.contains(name))
            request.result.createObjectStore(name, { keyPath: "id" });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          connection = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        connection = undefined;
        reject(Error("Không thể mở lịch sử trên thiết bị."));
      };
      request.onblocked = () => {
        connection = undefined;
        reject(
          Error(
            "Lịch sử đang được mở bởi phiên bản khác; hãy đóng các tab cũ.",
          ),
        );
      };
    });
  return connection;
}
async function all(
  store: string,
): Promise<{ key: IDBValidKey; value: unknown }[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly"),
      r = tx.objectStore(store).openCursor(),
      list: { key: IDBValidKey; value: unknown }[] = [];
    r.onsuccess = () => {
      const cursor = r.result;
      if (cursor) {
        list.push({ key: cursor.key, value: cursor.value });
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve(list);
    r.onerror = () => reject(Error("Không thể đọc lịch sử."));
    tx.onabort = () => reject(Error("Không thể đọc lịch sử."));
  });
}
async function clean<T>(
  store: string,
  valid: (v: unknown) => v is T,
): Promise<T[]> {
  const entries = await all(store),
    values: T[] = [];
  for (const entry of entries) {
    if (valid(entry.value)) {
      values.push(entry.value);
      continue;
    }
    const raw = serializeDamaged(entry.value);
    await keepRecovery({
      key: `indexeddb:${store}:${serializeDamaged(entry.key)}`.slice(0, 500),
      raw,
      reason: "Bản ghi IndexedDB sai định dạng; đã cách ly bản gốc.",
    });
    const db = await database();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, "readwrite"),
        s = tx.objectStore(store),
        r = s.get(entry.key);
      r.onsuccess = () => {
        if (r.result !== undefined && serializeDamaged(r.result) === raw)
          s.delete(entry.key);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(Error("Không thể cách ly lịch sử lỗi; bản gốc vẫn được giữ."));
    });
  }
  return values;
}
export async function revisionHistory() {
  return (await clean("revisions", isRevision))
    .map(({ id, createdAt, code, input, example, reason }) => ({
      id,
      createdAt,
      code,
      input,
      example,
      reason,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}
export async function recoveryHistory() {
  return (await clean("recovery", isRecovery)).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}
export async function keepRevision(
  draft: { code: string; input: string; example?: string },
  reason = "Tự lưu",
): Promise<void> {
  if (
    !isRevision({
      id: "pending",
      createdAt: Date.now(),
      ...draft,
      example: draft.example ?? "",
      reason,
    })
  )
    throw Error("Phiên bản lịch sử không hợp lệ hoặc quá lớn.");
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("revisions", "readwrite"),
      store = tx.objectStore("revisions"),
      request = store.getAll();
    request.onsuccess = () => {
      const list = (request.result as unknown[])
        .filter(isRevision)
        .sort((a, b) => b.createdAt - a.createdAt);
      if (list[0]?.code === draft.code && list[0]?.input === draft.input)
        return;
      store.put({
        id: crypto.randomUUID(),
        createdAt: Math.max(Date.now(), (list[0]?.createdAt ?? 0) + 1),
        code: draft.code,
        input: draft.input,
        example: draft.example ?? "",
        reason,
      } satisfies Revision);
      for (const old of list.slice(19)) store.delete(old.id);
    };
    tx.oncomplete = () => {
      if (typeof window !== "undefined")
        window.dispatchEvent(new Event("cv-history"));
      resolve();
    };
    tx.onerror = () =>
      reject(Error("Không thể lưu lịch sử. Bản hiện tại vẫn cần xuất JSON."));
    tx.onabort = () => reject(Error("Đã hủy lưu lịch sử."));
  });
}
export async function keepRecovery(
  record: Omit<RecoveryRecord, "id" | "createdAt">,
) {
  if (!isRecovery({ ...record, id: "pending", createdAt: Date.now() }))
    throw Error("Bản gốc phục hồi không hợp lệ hoặc vượt 32 MB.");
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    let changed = false;
    const tx = db.transaction("recovery", "readwrite"),
      store = tx.objectStore("recovery"),
      r = store.getAll();
    r.onsuccess = () => {
      const list = (r.result as unknown[])
        .filter(isRecovery)
        .sort((a, b) => b.createdAt - a.createdAt);
      if (list.some((x) => x.key === record.key && x.raw === record.raw))
        return;
      store.put({
        ...record,
        id: crypto.randomUUID(),
        createdAt: Math.max(Date.now(), (list[0]?.createdAt ?? 0) + 1),
      });
      changed = true;
      for (const old of list.slice(9)) store.delete(old.id);
    };
    tx.oncomplete = () => {
      if (changed && typeof window !== "undefined")
        window.dispatchEvent(new Event("cv-history"));
      resolve();
    };
    tx.onerror = () =>
      reject(Error("Không thể cất bản dữ liệu lỗi; mục gốc được giữ nguyên."));
    tx.onabort = () => reject(Error("Không thể cất bản dữ liệu lỗi."));
  });
}
export async function importRevisions(records: Revision[]) {
  for (const r of records.slice().sort((a, b) => a.createdAt - b.createdAt))
    await keepRevision(r, "Từ bản sao lưu");
}
/** Keep the history transaction uncommitted until synchronous workspace writes succeed. */
export async function restoreWithHistory(
  records: Revision[],
  current: { code: string; input: string; example: string } | null,
  apply: () => void,
  rollback: () => void,
) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("revisions", "readwrite"),
      store = tx.objectStore("revisions"),
      request = store.getAll();
    let failure: unknown;
    let touched = false;
    request.onsuccess = () => {
      try {
        let list = (request.result as unknown[])
          .filter(isRevision)
          .sort((a, b) => b.createdAt - a.createdAt);
        const add = (
          draft: { code: string; input: string; example: string },
          reason: string,
        ) => {
          if (list[0]?.code === draft.code && list[0]?.input === draft.input)
            return;
          list = [
            {
              ...draft,
              id: crypto.randomUUID(),
              createdAt: Math.max(Date.now(), (list[0]?.createdAt ?? 0) + 1),
              reason,
            },
            ...list,
          ];
        };
        for (const r of records
          .slice()
          .sort((a, b) => a.createdAt - b.createdAt))
          add(r, "Từ bản sao lưu");
        if (current) add(current, "Trước khi khôi phục");
        const next = list.slice(0, 20),
          ids = new Set(next.map((v) => v.id));
        touched = true;
        apply();
        for (const old of (request.result as unknown[]).filter(isRevision))
          if (!ids.has(old.id)) store.delete(old.id);
        for (const r of next) store.put(r);
      } catch (e) {
        failure = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      if (typeof window !== "undefined")
        window.dispatchEvent(new Event("cv-history"));
      resolve();
    };
    tx.onabort = () => {
      try {
        if (touched) rollback();
      } catch {
        reject(
          Error(
            "Khôi phục thất bại; chưa thể hoàn tác dữ liệu trên trình duyệt. Bản trước khi nhập nằm trong Kho dữ liệu gốc đã cất.",
          ),
        );
        return;
      }
      reject(
        failure instanceof Error
          ? failure
          : Error(
              "Không thể lưu lịch sử; đã hoàn tác dữ liệu học tập và giữ lịch sử cũ.",
            ),
      );
    };
    tx.onerror = () => {
      /* onabort handles rollback after the transaction is actually aborted. */
    };
  });
}
