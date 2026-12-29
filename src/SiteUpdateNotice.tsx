import { useSyncExternalStore } from "react";
import { siteUpdates } from "./site-updates";
export function SiteUpdateNotice({
  prepare,
  disabled,
}: {
  prepare: () => Promise<boolean> | boolean;
  disabled: boolean;
}) {
  const state = useSyncExternalStore(
    siteUpdates.subscribe,
    siteUpdates.snapshot,
  );
  if (!state.available) return null;
  return (
    <section className="update-notice" aria-label="Cập nhật CodeVision">
      <strong>Có phiên bản CodeVision mới</strong>
      <p>
        Giữ bản đang viết trước khi cập nhật. Các tab khác sẽ tự thông báo và
        chờ bạn lưu bài.
      </p>
      <button
        className="secondary"
        disabled={state.updating || disabled}
        onClick={() => void siteUpdates.activate(prepare)}
      >
        {state.updating ? "Đang cập nhật…" : "Lưu bài và cập nhật"}
      </button>
      {disabled && (
        <p>
          Hãy đợi chạy xong và giải quyết lỗi lưu/xung đột trước khi cập nhật.
        </p>
      )}
      {state.message && <p role="status">{state.message}</p>}
    </section>
  );
}
