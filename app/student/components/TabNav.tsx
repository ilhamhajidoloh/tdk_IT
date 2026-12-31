"use client";

import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  Award,
  Bell,
} from "lucide-react";
import { NAV_TABS, type Tab } from "./types";

const TAB_ICON_MAP: Record<Tab, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  grades: ClipboardList,
  schedule: CalendarDays,
  evaluation: Award,
  news: Bell,
};

const SHORT_LABELS: Record<Tab, string> = {
  overview: "หน้าหลัก",
  grades: "ผลการเรียน",
  schedule: "ตารางเรียน",
  evaluation: "ประเมิน",
  news: "ข่าวสาร",
};

interface TabNavProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  gradesCount: number;
}

export default function TabNav({ activeTab, setActiveTab, gradesCount }: TabNavProps) {
  return (
    <>
      {/* ── DESKTOP & TABLET STICKY TAB BAR ── */}
      <nav
        aria-label="เมนูหลักนักเรียน"
        className="app-nav hidden md:block sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 border-b border-border bg-card"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
            {NAV_TABS.map((tab) => {
              const Icon = TAB_ICON_MAP[tab.key];
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-current={isActive ? "page" : undefined}
                  className={`nav-item flex items-center gap-2 px-3.5 py-2 rounded-[3px] text-xs md:text-sm font-semibold whitespace-nowrap transition-all border shrink-0 ${
                    isActive
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-transparent text-muted-foreground border-transparent hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-primary-foreground" : "text-muted-foreground"
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.key === "grades" && gradesCount > 0 && (
                    <span
                      className={`ml-0.5 text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      {gradesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* ── MOBILE BOTTOM NAVIGATION ── */}
      <nav
        aria-label="เมนูหลักมือถือ"
        data-bottom-nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center gap-1 bg-card border-t border-border shadow-lg pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] pl-[max(0.375rem,env(safe-area-inset-left))] pr-[max(0.375rem,env(safe-area-inset-right))]"
      >
        <div className="flex flex-1 min-w-0 items-stretch justify-around overflow-x-auto scrollbar-hide">
          {NAV_TABS.map((tab) => {
            const Icon = TAB_ICON_MAP[tab.key];
            const isActive = activeTab === tab.key;
            return (
              <button
                key={`mob-${tab.key}`}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex min-w-11 flex-1 flex-col items-center justify-center py-1.5 px-0 rounded-xl transition-colors ${
                  isActive
                    ? "text-primary font-semibold bg-primary/8"
                    : "text-muted-foreground hover:text-foreground font-medium"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary rounded-full" />
                )}
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 transition-transform ${
                      isActive ? "scale-105 text-primary" : "text-muted-foreground"
                    }`}
                  />
                  {tab.key === "grades" && gradesCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 bg-primary text-primary-foreground text-[9px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center border-2 border-card">
                      {gradesCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-1 truncate max-w-full leading-tight">
                  {SHORT_LABELS[tab.key]}
                </span>
              </button>
            );
          })}
        </div>
        {/* The chat button docks here on phones, so it never covers the menu. */}
        <div id="chat-dock" className="md:hidden shrink-0 empty:hidden" />
      </nav>
    </>
  );
}
