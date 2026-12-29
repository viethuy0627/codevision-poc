export interface UpdateState {
  available: boolean;
  updating: boolean;
  message: string;
}
export class SiteUpdates {
  private state: UpdateState = {
    available: false,
    updating: false,
    message: "",
  };
  private listeners = new Set<() => void>();
  private worker: ServiceWorker | null = null;
  private original: ServiceWorker | null;
  private activated = false;
  private requested = false;
  private reloaded = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private cleanup: (() => void)[] = [];
  constructor(
    private container: ServiceWorkerContainer | null,
    private reload: () => void,
    private timeout = 20000,
  ) {
    this.original = container?.controller ?? null;
    container?.addEventListener("controllerchange", this.changed);
  }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(patch: Partial<UpdateState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  private finish() {
    if (this.reloaded) return;
    this.reloaded = true;
    clearTimeout(this.timer);
    this.reload();
  }
  private changed = () => {
    if (!this.original) {
      this.original = this.container?.controller ?? null;
      return;
    }
    this.activated = true;
    this.worker = null;
    if (this.requested) this.finish();
    else
      this.publish({
        available: true,
        updating: this.state.updating,
        message: "Phiên bản mới đã sẵn sàng. Lưu bài để tải lại giao diện.",
      });
  };
  observe(registration: ServiceWorkerRegistration) {
    const refresh = () => {
      if (registration.waiting && this.container?.controller) {
        if (this.worker !== registration.waiting) this.activated = false;
        this.worker = registration.waiting;
        this.publish({ available: true });
      }
    };
    const found = () => {
      const installing = registration.installing;
      if (!installing) return;
      const installed = () => queueMicrotask(refresh);
      installing.addEventListener("statechange", installed);
      this.cleanup.push(() =>
        installing.removeEventListener("statechange", installed),
      );
    };
    registration.addEventListener("updatefound", found);
    this.cleanup.push(() =>
      registration.removeEventListener("updatefound", found),
    );
    found();
    refresh();
  }
  async activate(save: () => Promise<boolean> | boolean) {
    if (this.state.updating || !this.state.available) return false;
    this.publish({ updating: true, message: "Đang giữ bản đang viết…" });
    try {
      if (!(await save())) {
        this.publish({
          updating: false,
          message: "Chưa thể cập nhật. Hãy xử lý lỗi lưu/xung đột và thử lại.",
        });
        return false;
      }
      this.requested = true;
      if (this.activated) {
        this.finish();
        return true;
      }
      if (!this.worker)
        throw Error("Phiên bản mới chưa sẵn sàng; hãy thử lại.");
      this.publish({ message: "Đã giữ bài; đang kích hoạt phiên bản mới…" });
      this.timer = setTimeout(() => {
        this.requested = false;
        this.publish({
          updating: false,
          message:
            "Chưa nhận được phản hồi cập nhật. Bài đã được giữ; bạn có thể thử lại.",
        });
      }, this.timeout);
      this.worker.postMessage({ type: "CV_ACTIVATE_UPDATE" });
      return true;
    } catch (e) {
      this.requested = false;
      clearTimeout(this.timer);
      this.publish({
        updating: false,
        message: e instanceof Error ? e.message : "Không thể cập nhật lúc này.",
      });
      return false;
    }
  }
  dispose() {
    this.container?.removeEventListener("controllerchange", this.changed);
    for (const fn of this.cleanup) fn();
    clearTimeout(this.timer);
    this.listeners.clear();
  }
}
export const siteUpdates = new SiteUpdates(
  typeof navigator !== "undefined" && "serviceWorker" in navigator
    ? navigator.serviceWorker
    : null,
  () => location.reload(),
);
