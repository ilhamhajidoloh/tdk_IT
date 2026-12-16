"use client";

import { useEffect, useId, useRef } from "react";
import { MoreVertical, Trash2 } from "lucide-react";

/**
 * The secondary action of a score row, kept out of the way of the inputs.
 * The native popover sits above scrolling containers and closes on Escape or an
 * outside click by itself.
 */
export default function RowMenu({ label, disabled, onDelete }: { label: string; disabled: boolean; onDelete: () => void }) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // The menu is placed from the button's position, so scrolling closes it.
  useEffect(() => {
    const close = () => {
      if (menuRef.current?.matches(":popover-open")) menuRef.current.hidePopover();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, []);

  const place = () => {
    const menu = menuRef.current;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!menu || !rect) return;
    const above = rect.bottom + 64 > window.innerHeight;
    menu.style.top = above ? "auto" : `${rect.bottom + 4}px`;
    menu.style.bottom = above ? `${window.innerHeight - rect.top + 4}px` : "auto";
    menu.style.right = `${document.documentElement.clientWidth - rect.right}px`;
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        onClick={place}
        disabled={disabled}
        aria-label={label}
        className="inline-flex items-center justify-center w-11 h-11 md:w-9 md:h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        className="fixed inset-auto m-0 min-w-40 p-1 rounded-xl border border-border bg-card text-foreground shadow-lg"
      >
        <button
          type="button"
          onClick={() => {
            menuRef.current?.hidePopover();
            onDelete();
          }}
          className="flex w-full items-center gap-2 min-h-11 px-3 rounded-lg text-sm font-semibold text-destructive hover:bg-status-danger-soft cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          ลบคะแนน
        </button>
      </div>
    </>
  );
}
