"use client";

import {
  LayoutDashboard,
  PenLine,
  ClipboardCheck,
  Users,
  TrendingUp,
  CalendarDays,
  Award,
  CircleCheck,
  BookOpen,
  Bell,
  History,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { NAV_TABS, type Tab } from "./types";

const TAB_ICON_MAP: Record<Tab, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  enter: PenLine,
  status: ClipboardCheck,
  homeroom: Users,
  "yearly-average": TrendingUp,
  schedule: CalendarDays,
  evaluate: Award,
  attendance: CircleCheck,
  books: BookOpen,
  news: Bell,
  history: History,
};

interface TabNavProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  onTabChange?: (tab: Tab) => void;
  enterBadge?: string;
  homeroomBadge?: number;
  isClerical?: boolean;
}

export default function TabNav({
  activeTab,
  setActiveTab,
  onTabChange,
  enterBadge,
  homeroomBadge,
  isClerical,
}: TabNavProps) {
  const visibleTabs = isClerical
    ? [
        ...NAV_TABS,
        {
          key: "books" as Tab,
          label: "หนังสือรับ-ส่ง",
          icon: "",
        },
      ]
    : NAV_TABS;

  // Keeps the open tab in view when the row is wider than the screen.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current) return;
    const offset = current.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollLeft += offset - (row.clientWidth - current.offsetWidth) / 2;
  }, [activeTab, isClerical]);

  return (
    <nav
      aria-label="เมนูหลักครูผู้สอน"
      className="app-nav sticky top-16 z-20 border-b border-border bg-card"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2">
        <div ref={rowRef} className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
          {visibleTabs.map((tab) => {
            const Icon = TAB_ICON_MAP[tab.key];
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => (onTabChange ?? setActiveTab)(tab.key)}
                className={`nav-item flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-[3px] text-sm sm:text-sm font-semibold whitespace-nowrap transition-colors border shrink-0 ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-transparent text-muted-foreground border-transparent hover:bg-muted hover:text-foreground"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-primary-foreground" : "text-muted-foreground"
                    }`}
                  />
                )}
                <span>{tab.label}</span>
                {tab.key === "enter" && enterBadge && (
                  <span
                    className={`ml-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {enterBadge}
                  </span>
                )}
                {tab.key === "homeroom" && homeroomBadge !== undefined && (
                  <span
                    className={`ml-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {homeroomBadge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {/* The chat button docks here on phones, so it never covers page controls. */}
        <div id="chat-dock" className="md:hidden shrink-0 empty:hidden" />
      </div>
    </nav>
  );
}
