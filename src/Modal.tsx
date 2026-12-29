import { useLayoutEffect, useRef, type ComponentProps } from "react";
export function Modal({
  onClose,
  ...props
}: ComponentProps<"section"> & { onClose: () => void }) {
  const ref = useRef<HTMLElement>(null),
    close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const opener = document.activeElement as HTMLElement | null;
    const backdrop = root.closest(".modal-backdrop"),
      siblings = [...(backdrop?.parentElement?.children ?? [])].filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el !== backdrop,
      ),
      previous = siblings.map((el) => el.inert);
    siblings.forEach((el) => (el.inert = true));
    const focusable = () =>
      [
        ...root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex="0"]',
        ),
      ].filter(
        (el) =>
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility !== "hidden",
      );
    (
      root.querySelector<HTMLElement>('button[aria-label="Đóng"]') ??
      focusable()[0] ??
      root
    ).focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }
      if (event.key === "Tab") {
        const list = focusable(),
          first = list[0] ?? root,
          last = list.at(-1) ?? root,
          active = document.activeElement;
        if (!root.contains(active)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && (active === first || active === root)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || active === root)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    root.addEventListener("keydown", key, true);
    return () => {
      root.removeEventListener("keydown", key, true);
      siblings.forEach((el, i) => (el.inert = previous[i]));
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <section
      {...props}
      ref={ref}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    />
  );
}
