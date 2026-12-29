export interface Revision {
  id: string;
  createdAt: number;
  code: string;
  input: string;
  example: string;
  reason: string;
}
export interface RecoveryRecord {
  id: string;
  createdAt: number;
  key: string;
  raw: string;
  reason: string;
}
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
async function all<T>(store: string): Promise<T[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly"),
      r = tx.objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result as T[]);
    r.onerror = () => reject(Error("Không thể đọc lịch sử."));
  });
}
export async function revisionHistory() {
  return (await all<Revision>("revisions")).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}
export async function recoveryHistory() {
  return (await all<RecoveryRecord>("recovery")).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}
export async function keepRevision(
  draft: { code: string; input: string; example?: string },
  reason = "Tự lưu",
): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("revisions", "readwrite"),
      store = tx.objectStore("revisions"),
      request = store.getAll();
    request.onsuccess = () => {
      const list = (request.result as Revision[]).sort(
        (a, b) => b.createdAt - a.createdAt,
      );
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
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("recovery", "readwrite"),
      store = tx.objectStore("recovery"),
      r = store.getAll();
    r.onsuccess = () => {
      const list = (r.result as RecoveryRecord[]).sort(
        (a, b) => b.createdAt - a.createdAt,
      );
      if (list.some((x) => x.key === record.key && x.raw === record.raw))
        return;
      store.put({ ...record, id: crypto.randomUUID(), createdAt: Date.now() });
      for (const old of list.slice(9)) store.delete(old.id);
    };
    tx.oncomplete = () => {
      if (typeof window !== "undefined")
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
