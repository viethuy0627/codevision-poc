import { expect, it, vi, afterEach } from "vitest";
import { SiteUpdates } from "../src/site-updates";
afterEach(() => vi.useRealTimers());
function setup(waiting = true) {
  const old = {} as ServiceWorker,
    next = { postMessage: vi.fn() } as unknown as ServiceWorker;
  const container = Object.assign(new EventTarget(), {
    controller: old,
  }) as unknown as ServiceWorkerContainer;
  const reg = Object.assign(new EventTarget(), {
    waiting: waiting ? next : null,
    installing: null,
  }) as unknown as ServiceWorkerRegistration;
  const reload = vi.fn(),
    updates = new SiteUpdates(container, reload, 1000);
  updates.observe(reg);
  return { updates, container, reg, next, reload };
}
it("waits for save and controller change, then reloads once", async () => {
  const s = setup(),
    save = vi.fn(async () => true);
  expect(s.updates.snapshot().available).toBe(true);
  await s.updates.activate(save);
  expect(save).toHaveBeenCalledOnce();
  expect(s.next.postMessage).toHaveBeenCalledWith({
    type: "CV_ACTIVATE_UPDATE",
  });
  expect(s.reload).not.toHaveBeenCalled();
  s.container.dispatchEvent(new Event("controllerchange"));
  s.container.dispatchEvent(new Event("controllerchange"));
  expect(s.reload).toHaveBeenCalledOnce();
  s.updates.dispose();
});
it("does not activate or reload when save fails", async () => {
  const s = setup();
  expect(await s.updates.activate(() => false)).toBe(false);
  expect(s.next.postMessage).not.toHaveBeenCalled();
  expect(s.reload).not.toHaveBeenCalled();
  expect(s.updates.snapshot().updating).toBe(false);
  s.updates.dispose();
});
it("another tab activating an update does not discard this tab's draft", async () => {
  const s = setup();
  s.container.dispatchEvent(new Event("controllerchange"));
  expect(s.reload).not.toHaveBeenCalled();
  expect(s.updates.snapshot().available).toBe(true);
  await s.updates.activate(() => true);
  expect(s.reload).toHaveBeenCalledOnce();
  s.updates.dispose();
});
it("unblocks retry after activation timeout", async () => {
  vi.useFakeTimers();
  const s = setup();
  await s.updates.activate(() => true);
  vi.advanceTimersByTime(1001);
  expect(s.updates.snapshot().updating).toBe(false);
  expect(s.reload).not.toHaveBeenCalled();
  expect(await s.updates.activate(() => true)).toBe(true);
  s.updates.dispose();
});
it("shows no update on first install", () => {
  const s = setup(false);
  expect(s.updates.snapshot().available).toBe(false);
  s.updates.dispose();
});
it("does not request two activations while save is pending", async () => {
  const s = setup();
  let finish!: (v: boolean) => void;
  const pending = s.updates.activate(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
  );
  expect(await s.updates.activate(() => true)).toBe(false);
  finish(true);
  await pending;
  expect(s.next.postMessage).toHaveBeenCalledOnce();
  s.updates.dispose();
});
it("keeps editing blocked if another tab activates while save is pending", async () => {
  const s = setup();
  let finish!: (v: boolean) => void;
  const pending = s.updates.activate(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
  );
  s.container.dispatchEvent(new Event("controllerchange"));
  expect(s.updates.snapshot().updating).toBe(true);
  expect(s.reload).not.toHaveBeenCalled();
  finish(true);
  await pending;
  expect(s.reload).toHaveBeenCalledOnce();
  s.updates.dispose();
});
it("activates the newest waiting worker after an earlier update from another tab", async () => {
  const s = setup();
  s.container.dispatchEvent(new Event("controllerchange"));
  const newest = { postMessage: vi.fn() } as unknown as ServiceWorker;
  const reg = Object.assign(new EventTarget(), {
    waiting: newest,
    installing: null,
  }) as unknown as ServiceWorkerRegistration;
  s.updates.observe(reg);
  await s.updates.activate(() => true);
  expect(newest.postMessage).toHaveBeenCalledOnce();
  expect(s.reload).not.toHaveBeenCalled();
  s.container.dispatchEvent(new Event("controllerchange"));
  expect(s.reload).toHaveBeenCalledOnce();
  s.updates.dispose();
});
