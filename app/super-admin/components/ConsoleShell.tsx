"use client";

import { useState } from "react";
import {
  Building2,
  ClipboardList,
  Command,
  LayoutGrid,
  LogOut,
  Menu,
  RefreshCw,
  UserCheck,
  UserCog,
  X,
} from "lucide-react";
import ThemeToggle from "../../components/ThemeToggle";
import type { ConsoleNavKey } from "./types";

interface ConsoleShellProps {
  activeNav: ConsoleNavKey;
  onSelectNav: (nav: ConsoleNavKey) => void;
  title: string;
  subtitle?: string;
  username: string;
  counts?: {
    schools?: number;
    pendingRequests?: number;
    admins?: number;
  };
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onLogout: () => void;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}

export default function ConsoleShell({
  activeNav,
  onSelectNav,
  title,
  subtitle,
  username,
  counts,
  onRefresh,
  isRefreshing,
  onLogout,
  primaryAction,
  children,
}: ConsoleShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems: {
    key: ConsoleNavKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: "alert" | "neutral";
  }[] = [
    { key: "overview", label: "ภาพรวมเครือข่าย", icon: LayoutGrid },
    {
      key: "schools",
      label: "โรงเรียนในระบบ",
      icon: Building2,
      badge: counts?.schools,
      badgeTone: "neutral",
    },
    {
      key: "requests",
      label: "คำขออนุมัติ",
      icon: ClipboardList,
      badge: counts?.pendingRequests,
      badgeTone: counts?.pendingRequests ? "alert" : "neutral",
    },
    {
      key: "admins",
      label: "ผู้ดูแลระบบ",
      icon: UserCheck,
      badge: counts?.admins,
      badgeTone: "neutral",
    },
  ];

  const triggerCommandPalette = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--rail)] text-foreground">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <button
          type="button"
          onClick={() => {
            onSelectNav("overview");
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground text-background text-xs font-extrabold tracking-tight">
            TK
          </span>
          <span className="leading-none">
            <span className="block text-[13px] font-bold tracking-tight text-foreground">
              TDK IT
            </span>
            <span className="mt-0.5 block font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Control Plane
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
          aria-label="ปิดเมนู"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="app-nav flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="เมนูหลัก Super Admin">
        <p className="px-2.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle-foreground">
          Platform
        </p>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                onSelectNav(item.key);
                setMobileNavOpen(false);
              }}
              className={`nav-item group flex w-full items-center justify-between rounded-[3px] px-2.5 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? "bg-muted font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-primary"
                      : "text-subtle-foreground group-hover:text-foreground"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {typeof item.badge === "number" && item.badge > 0 && (
                <span
                  className={`ml-2 inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    item.badgeTone === "alert"
                      ? "bg-rose-600 text-white"
                      : isActive
                      ? "bg-card text-foreground border border-border"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-4 border-t border-border" />

        <p className="px-2.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle-foreground">
          Workspace
        </p>

        <button
          type="button"
          onClick={() => {
            onSelectNav("profile");
            setMobileNavOpen(false);
          }}
          aria-current={activeNav === "profile" ? "page" : undefined}
          className={`nav-item group flex w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-[13px] font-medium transition-colors ${
            activeNav === "profile"
              ? "bg-muted font-semibold text-foreground"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <UserCog
            className={`h-4 w-4 shrink-0 ${
              activeNav === "profile"
                ? "text-primary"
                : "text-subtle-foreground group-hover:text-foreground"
            }`}
          />
          <span className="truncate">บัญชีและความปลอดภัย</span>
        </button>
      </nav>

      {/* Bottom account bar */}
      <div className="border-t border-border p-3">
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectNav("profile");
              setMobileNavOpen(false);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
              {username.charAt(0).toUpperCase() || "S"}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-mono text-xs font-semibold text-foreground">
                {username}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                Super Admin
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Left Rail */}
      <aside className="hidden w-60 shrink-0 border-r border-border lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-border shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Sticky Top Bar */}
        <header className="app-cover sticky top-0 z-30 flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-mono text-xs text-subtle-foreground min-[420px]:inline">
                super-admin
              </span>
              <span className="hidden text-subtle-foreground/60 sm:inline">/</span>
              <h1 className="truncate font-semibold text-foreground">{title}</h1>
              {subtitle && (
                <span className="hidden truncate text-xs text-muted-foreground xl:inline">
                  — {subtitle}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Command palette trigger */}
            <button
              type="button"
              onClick={triggerCommandPalette}
              title="เปิด Command Palette (Ctrl+K)"
              className="hidden h-8 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground md:inline-flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>คำสั่งด่วน</span>
              <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px] text-subtle-foreground">
                ⌘K
              </kbd>
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                title="รีเฟรชข้อมูล"
                aria-label="รีเฟรชข้อมูล"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
              </button>
            )}

            <ThemeToggle className="!h-8 !w-8 !rounded-lg" />

            {primaryAction}
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
