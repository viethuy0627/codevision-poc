import { useEffect, useState } from "react";
import {
  getStorageIssues,
  resetStoredKey,
  revisionHistory,
  recoveryHistory,
  readLocal,
} from "./workspace";
import type { Revision, RecoveryRecord } from "./archive";
export function downloadText(
  name: string,
  text: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function RecoveryPanel() {
  const [issues, setIssues] = useState(getStorageIssues),
    [message, setMessage] = useState("");
  useEffect(() => {
    const update = () => setIssues(getStorageIssues());
    window.addEventListener("cv-storage-issue", update);
    return () => window.removeEventListener("cv-storage-issue", update);
  }, []);
  if (!issues.length && !message) return null;
  return (
    <section className="recovery-panel" aria-label="Phục hồi dữ liệu">
      <h3>Phục hồi dữ liệu</h3>
      <p>
        Dữ liệu gốc được giữ nguyên. Mục lỗi đang dùng giá trị an toàn và chưa
        bị ghi đè.
      </p>
      {issues.map((issue) => (
        <div key={issue.key}>
          <strong>{issue.key}</strong>
          <p>{issue.reason}</p>
          <div className="tool-row">
            <button
              className="secondary"
              onClick={() =>
                downloadText(
                  `codevision-${issue.key}-original.txt`,
                  issue.raw,
                  "text/plain",
                )
              }
            >
              Xuất bản gốc {issue.key}
            </button>
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await resetStoredKey(issue.key);
                  setMessage(
                    `Đã cất bản gốc ${issue.key} vào kho phục hồi và dùng dữ liệu an toàn.`,
                  );
                } catch (e) {
                  setMessage(
                    e instanceof Error
                      ? e.message
                      : "Chưa thể đặt lại. Hãy xuất bản gốc để giữ dữ liệu.",
                  );
                }
              }}
            >
              Cất bản gốc và đặt lại {issue.key}
            </button>
          </div>
        </div>
      ))}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
export function HistoryPanel({
  onLoad,
}: {
  onLoad: (code: string, input: string) => void;
}) {
  const [history, setHistory] = useState<Revision[]>([]),
    [recovery, setRecovery] = useState<RecoveryRecord[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      Promise.all([revisionHistory(), recoveryHistory()])
        .then(([h, r]) => {
          if (active) {
            setHistory(h);
            setRecovery(r);
          }
        })
        .catch((e) => {
          if (active)
            setError(
              e instanceof Error ? e.message : "Không đọc được lịch sử.",
            );
        });
    void load();
    window.addEventListener("cv-history", load);
    return () => {
      active = false;
      window.removeEventListener("cv-history", load);
    };
  }, []);
  return (
    <section className="history-panel">
      <h3>Lịch sử trên thiết bị · tối đa 20 phiên bản</h3>
      <p className="panel-note">
        Lịch sử lưu bằng IndexedDB sau khi ngừng gõ và trước khi mở code khác.
        Dữ liệu vẫn cần bản JSON riêng để chuyển thiết bị.
      </p>
      {error && <p role="status">{error}</p>}
      {history.map((r, i) => (
        <article className="revision-card" key={r.id}>
          <strong>
            Phiên bản {i + 1} · {new Date(r.createdAt).toLocaleString("vi-VN")}
          </strong>
          <p>
            {r.reason} · {r.code.split("\n").length} dòng
          </p>
          <details>
            <summary>Xem nội dung phiên bản {i + 1}</summary>
            <pre>{r.code}</pre>
            <pre>Input: {r.input}</pre>
          </details>
          <div className="tool-row">
            <button
              className="secondary"
              onClick={() => onLoad(r.code, r.input)}
            >
              Khôi phục phiên bản {i + 1}
            </button>
            <button
              className="secondary"
              onClick={() =>
                downloadText(
                  `codevision-revision-${r.createdAt}.cpp`,
                  r.code,
                  "text/plain",
                )
              }
            >
              Xuất phiên bản {i + 1}
            </button>
          </div>
        </article>
      ))}
      {!history.length && !error && <p>Chưa có phiên bản trước.</p>}
      {recovery.length > 0 && (
        <details>
          <summary>Kho dữ liệu gốc đã cất ({recovery.length})</summary>
          {recovery.map((r) => (
            <article key={r.id}>
              <p>
                {r.key} · {new Date(r.createdAt).toLocaleString("vi-VN")}
              </p>
              <button
                className="secondary"
                onClick={() =>
                  downloadText(
                    `codevision-recovery-${r.createdAt}.${r.key === "workspace-before-import" ? "json" : "txt"}`,
                    r.raw,
                    "text/plain",
                  )
                }
              >
                Xuất dữ liệu gốc {r.key}
              </button>
            </article>
          ))}
        </details>
      )}
    </section>
  );
}
export function StorageHealth() {
  const [usage, setUsage] = useState<StorageEstimate | null>(null),
    [persistent, setPersistent] = useState(false),
    [message, setMessage] = useState(""),
    [last, setLast] = useState(() => {
      try {
        const value = readLocal<unknown>("cv-last-backup", "");
        return typeof value === "string" ? value : "";
      } catch {
        return "";
      }
    });
  useEffect(() => {
    void navigator.storage
      ?.estimate()
      .then(setUsage)
      .catch(() => {});
    void navigator.storage
      ?.persisted()
      .then(setPersistent)
      .catch(() => {});
    const changed = () => {
      try {
        const value = readLocal<unknown>("cv-last-backup", "");
        setLast(typeof value === "string" ? value : "");
      } catch {
        /* Storage can be disabled. */
      }
    };
    window.addEventListener("cv-backup", changed);
    return () => window.removeEventListener("cv-backup", changed);
  }, []);
  const mb = (value?: number) =>
    value === undefined ? "?" : (value / 1048576).toFixed(1);
  const due =
    !last ||
    !Number.isFinite(Date.parse(last)) ||
    Date.now() - Date.parse(last) > 7 * 86400000;
  return (
    <section className="storage-health" aria-label="Dung lượng và sao lưu">
      <h3>Dữ liệu trên thiết bị</h3>
      <p>
        {usage
          ? `Ước tính ${mb(usage.usage)} / ${mb(usage.quota)} MB cho website này (gồm cache offline và AI).`
          : "Trình duyệt chưa cung cấp số liệu dung lượng."}
      </p>
      <p>
        {last && Number.isFinite(Date.parse(last))
          ? `Lần yêu cầu tải JSON gần nhất: ${new Date(last).toLocaleString("vi-VN")}.`
          : "Chưa ghi nhận lần xuất JSON."}{" "}
        Website không kiểm tra được tệp đã được cất an toàn.
      </p>
      {due && (
        <p className="tool-message">
          Nên xuất JSON ngay và sau mỗi tuần có học để giữ code, bộ test, tiến
          độ và lịch sử.
        </p>
      )}
      <p>
        {persistent
          ? "Trình duyệt đã cấp lưu trữ bền vững."
          : "Trình duyệt có thể thu hồi dữ liệu khi thiếu dung lượng."}{" "}
        Xóa dữ liệu trang vẫn xóa lịch sử; cần bản sao riêng.
      </p>
      <button
        className="secondary"
        disabled={persistent || !navigator.storage?.persist}
        onClick={async () => {
          try {
            const granted = await navigator.storage.persist();
            setPersistent(granted);
            setMessage(
              granted
                ? "Đã cấp lưu trữ bền vững cho website."
                : "Trình duyệt chưa cấp quyền. Bạn vẫn có thể xuất JSON.",
            );
          } catch {
            setMessage("Chưa thể yêu cầu lưu trữ bền vững. Hãy xuất JSON.");
          }
        }}
      >
        Yêu cầu giữ dữ liệu lâu dài
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
