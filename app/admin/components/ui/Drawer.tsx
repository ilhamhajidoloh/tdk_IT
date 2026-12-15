"use client";

import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import ModalPortal from "@/app/components/ModalPortal";
import { useDialogA11y } from "@/app/components/useDialogA11y";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  widthClassName?: string;
}

/**
 * Right-side slide-over drawer with ModalPortal, Esc-to-close, and focus trap.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClassName = "max-w-lg",
}: DrawerProps) {
  const panelRef = useDialogA11y<HTMLDivElement>(open, onClose);
  const titleId = useId();

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex justify-end"
        role="presentation"
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/40 transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Panel */}
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={[
            "relative z-10 w-full h-full flex flex-col",
            "bg-[var(--surface-card)] text-[var(--ink)] border-l border-[var(--border-hairline)] shadow-xl",
            "focus:outline-none",
            widthClassName,
          ].join(" ")}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border-hairline)] shrink-0">
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-bold text-[var(--ink)] truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="min-w-[44px] min-h-[44px] -mr-2 -my-1 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {/* Footer */}
          {footer && (
            <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)] shrink-0 flex items-center justify-end gap-2">
              {footer}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}

export default Drawer;
