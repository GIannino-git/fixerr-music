"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Visible, tabbable descendants of `root`, in DOM order. */
export function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.tabIndex < 0 || el.closest("[inert]")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0 || el.getClientRects().length > 0;
  });
}

type Options = {
  /** Whether the dialog is open. Everything else is read through refs, so it can change freely between renders. */
  open: boolean;
  /** Called on Escape. The caller sets its own state to closed. */
  onClose: () => void;
  /** Where focus goes when the dialog closes. Defaults to whatever was focused when it opened. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** Lock page scroll while open (default true). */
  lockScroll?: boolean;
};

/**
 * Minimal accessible modal behaviour, no dependencies:
 * - moves focus into the dialog on open (an element marked `data-autofocus`, else the first focusable, else the container);
 * - keeps Tab / Shift+Tab inside the dialog and pulls focus back if it escapes;
 * - closes on Escape;
 * - restores focus to the opener (or `returnFocusRef`) on close;
 * - optionally locks body scroll.
 *
 * Attach the returned ref to the element that carries `role="dialog"` and `aria-modal="true"`.
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>({ open, onClose, returnFocusRef, lockScroll = true }: Options) {
  const ref = useRef<T | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    if (!root) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const returnTarget = returnFocusRef?.current ?? opener;

    const initial = root.querySelector<HTMLElement>("[data-autofocus]") ?? focusableIn(root)[0] ?? root;
    if (initial === root && !root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
    initial.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusableIn(root);
      if (items.length === 0) { e.preventDefault(); root.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = !!active && root.contains(active);
      if (e.shiftKey && (!inside || active === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || active === last)) { e.preventDefault(); first.focus(); }
    };
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as Node | null;
      if (t && !root.contains(t)) (focusableIn(root)[0] ?? root).focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocusIn);

    const prevOverflow = document.body.style.overflow;
    if (lockScroll) document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocusIn);
      if (lockScroll) document.body.style.overflow = prevOverflow;
      if (returnTarget && returnTarget.isConnected) returnTarget.focus({ preventScroll: true });
    };
    // Only (re)run when the open state changes; callbacks are read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return ref;
}
