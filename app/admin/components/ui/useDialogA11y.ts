"use client";

import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs, oldest first. Only the topmost one reacts to keys, so Esc on a
// dialog stacked over another closes just the top one.
const openStack: object[] = [];

// Shared scroll lock: restore the page's original overflow only when the last
// dialog closes, whatever order they close in.
let scrollLocks = 0;
let savedOverflow = "";
function lockScroll() {
  if (scrollLocks++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
}
function unlockScroll() {
  if (--scrollLocks === 0) document.body.style.overflow = savedOverflow;
}

/**
 * Shared dialog behaviour: Esc closes, Tab is trapped inside the panel,
 * background scroll is locked, and focus returns to the opener on close.
 *
 * Attach the returned ref to the dialog panel (the element that also carries
 * role="dialog" and aria-modal="true"). Call the hook before any early
 * `return null` so hook order stays stable.
 */
export function useDialogA11y<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  onClose: () => void
) {
  const panelRef = useRef<T | null>(null);
  // Keep the latest onClose without re-running the effect (which would
  // otherwise steal focus back to the first field on every parent render).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    const token = {};
    openStack.push(token);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    lockScroll();

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      const first = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (first ?? panel).focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      const panel = panelRef.current;
      if (!panel || openStack[openStack.length - 1] !== token) return;

      if (e.key === "Escape") {
        // Let an open select/popup or nested dialog handle its own Esc first.
        if (e.defaultPrevented) return;
        // A SweetAlert2 popup (confirm over this dialog) owns Esc while visible.
        if (document.querySelector(".swal2-container")) return;
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key !== "Tab") return;

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (!panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      const at = openStack.indexOf(token);
      if (at !== -1) openStack.splice(at, 1);
      document.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
      previouslyFocused?.focus?.();
    };
  }, [open]);

  return panelRef;
}
