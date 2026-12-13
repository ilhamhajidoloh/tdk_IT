import { type ReactNode } from "react";

export const STAT_COLOR_MAP: Record<string, string> = {
  indigo: "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  green: "bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400",
  blue: "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400",
  red: "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400",
  purple: "bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400",
  amber: "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400",
  slate: "bg-muted text-foreground",
};

export default function SectionHeader({
  title,
  subtitle,
  count,
  countLabel,
  children,
}: {
  icon: string;
  color: keyof typeof STAT_COLOR_MAP;
  title: string;
  subtitle: string;
  count?: number;
  countLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-between items-end gap-4 mb-5 pb-3 border-b-2 border-[var(--ink)]">
      <div className="min-w-0">
        <h2 className="text-2xl sm:text-[1.75rem] font-bold leading-snug text-foreground">{title}</h2>
        <p className="text-muted-foreground text-sm mt-0.5">
          {subtitle}
          {count !== undefined && (
            <span className="ml-2 font-bold text-[var(--ink)] tabular-nums">
              {count}
              {countLabel ? ` ${countLabel}` : ""}
            </span>
          )}
        </p>
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap">{children}</div>}
    </div>
  );
}
