"use client";

import { useCallback } from "react";
import { useDialogA11y } from "@/app/components/useDialogA11y";

/**
 * Drop-in dialog behaviour for hand-written overlays that cannot call a hook
 * themselves (conditionally rendered inside a large component).
 *
 * Render it as the first child of the dialog panel, and put role="dialog",
 * aria-modal="true", aria-labelledby and tabIndex={-1} on that panel. It is
 * mounted only while the dialog is shown, so the dialog is always "open".
 * Gives: Esc to close, Tab trap, scroll lock, focus return to the opener.
 */
export function DialogBehavior({ onClose }: { onClose: () => void }) {
  const panelRef = useDialogA11y<HTMLElement>(true, onClose);

  // Stable callback ref: the panel is the marker's parent and must not be
  // detached/reattached on every render.
  const markerRef = useCallback(
    (node: HTMLSpanElement | null) => {
      if (node) panelRef.current = node.parentElement;
    },
    [panelRef]
  );

  return <span hidden aria-hidden="true" ref={markerRef} />;
}
