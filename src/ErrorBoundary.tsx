import { Component, type ReactNode, type ErrorInfo } from "react";
import { downloadText } from "./RecoveryPanel";
import { storageKeys } from "./workspace";
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Keep code and personal data out of remote logs. */
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-recovery" role="alert">
        <h1>CodeVision cần khôi phục giao diện</h1>
        <p>
          Code vẫn nằm trong bộ nhớ trình duyệt. Bạn có thể xuất bản gốc trước
          khi tải lại; trang không tự xóa dữ liệu.
        </p>
        <button
          onClick={() => {
            const data: Record<string, string | null> = {};
            for (const key of storageKeys) {
              try {
                data[key] = localStorage.getItem(key);
              } catch {
                data[key] = "[storage unavailable]";
              }
            }
            downloadText(
              "codevision-emergency-storage.json",
              JSON.stringify(
                { format: "CodeVisionEmergencyRaw", version: 1, data },
                null,
                2,
              ),
            );
          }}
        >
          Xuất dữ liệu gốc trên thiết bị
        </button>
        <button onClick={() => location.reload()}>Tải lại CodeVision</button>
        <p>
          Bản xuất khẩn cấp chứa chuỗi dữ liệu gốc, cần kiểm tra trước khi nhập;
          không phải bản JSON học tập thông thường.
        </p>
      </main>
    );
  }
}
