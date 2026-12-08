"use client";

import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

export interface ToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  secondaryActions?: ReactNode;
  primaryAction?: ReactNode;
  className?: string;
}

/**
 * Single-line admin toolbar combining search, inline filters, and primary action.
 */
export function Toolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "ค้นหา...",
  filters,
  secondaryActions,
  primaryAction,
  className = "",
}: ToolbarProps) {
  const showSearch = typeof onSearchChange === "function";

  return (
    <div
      className={[
        "flex flex-wrap items-center justify-between gap-2.5 py-2",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        {showSearch && (
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full min-h-[44px] pl-9 pr-8 py-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
        {filters}
      </div>

      {(secondaryActions || primaryAction) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </div>
  );
}

export default Toolbar;
