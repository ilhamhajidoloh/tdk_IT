"use client";

import { useMemo } from "react";
import {
  Ban,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  DEFAULT_ENABLED_MODULES,
  MODULE_DEFINITIONS,
  type SchoolRequest,
} from "./types";

export type RequestFilter = "all" | "pending" | "approved" | "denied";

interface RequestsSectionProps {
  requests: SchoolRequest[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filter: RequestFilter;
  onFilterChange: (f: RequestFilter) => void;
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
  onReview: (request: SchoolRequest, status: "approved" | "denied") => void;
}

export default function RequestsSection({
  requests,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  selectedRequestId,
  onSelectRequest,
  onReview,
}: RequestsSectionProps) {
  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let denied = 0;
    for (const r of requests) {
      if (r.status === "pending") pending++;
      else if (r.status === "approved") approved++;
      else if (r.status === "denied") denied++;
    }
    return { all: requests.length, pending, approved, denied };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.school_name.toLowerCase().includes(q) ||
        r.subdomain.toLowerCase().includes(q) ||
        (r.requester_username || "").toLowerCase().includes(q) ||
        (r.requester_email || "").toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, filter]);

  const activeRequest =
    filteredRequests.find((r) => r.id === selectedRequestId) ||
    filteredRequests[0] ||
    null;

  const filterChips: { key: RequestFilter; label: string; count: number }[] = [
    { key: "all", label: "ทั้งหมด", count: counts.all },
    { key: "pending", label: "รอพิจารณา", count: counts.pending },
    { key: "approved", label: "อนุมัติแล้ว", count: counts.approved },
    { key: "denied", label: "ไม่อนุมัติ", count: counts.denied },
  ];

  const statusBadge = (status: SchoolRequest["status"]) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          อนุมัติแล้ว
        </span>
      );
    }
    if (status === "denied") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          <XCircle className="h-3.5 w-3.5" />
          ไม่อนุมัติ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
        <Clock3 className="h-3.5 w-3.5" />
        รอพิจารณา
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => {
            const isActive = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onFilterChange(chip.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ค้นหาชื่อโรงเรียน, ผู้ส่ง..."
            className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-8 text-sm text-foreground placeholder:text-subtle-foreground focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:focus:border-teal-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subtle-foreground hover:text-foreground"
              aria-label="ล้างคำค้นหา"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Workspace */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-subtle-foreground" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            ไม่พบคำขอสร้างโรงเรียน
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            เมื่อมีผู้ส่งคำขอเพิ่มโรงเรียนใหม่ จะปรากฏรายการให้พิจารณาที่นี่
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Master List */}
          <div className="overflow-hidden rounded-xl border border-border bg-card lg:col-span-5">
            <div className="border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              รายการคำขอ ({filteredRequests.length})
            </div>
            <div className="max-h-[640px] divide-y divide-border overflow-y-auto">
              {filteredRequests.map((req) => {
                const isSelected = activeRequest?.id === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onSelectRequest(req.id)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? "bg-teal-600/[0.06] dark:bg-teal-400/[0.08]"
                        : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {req.school_name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                        ?school={req.subdomain}
                      </p>
                      <p className="mt-1.5 text-[11px] text-subtle-foreground">
                        {req.requester_username || req.requester_email || "ไม่ระบุผู้ส่ง"} ·{" "}
                        {new Date(req.created_at).toLocaleDateString("th-TH", {
                          day: "numeric",
                          month: "short",
                          year: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="shrink-0">{statusBadge(req.status)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail & Review Pane */}
          {activeRequest && (
            <article className="flex flex-col rounded-xl border border-border bg-card lg:col-span-7">
              {/* Detail Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-foreground">
                      {activeRequest.school_name}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {activeRequest.school_name_en && (
                        <span>{activeRequest.school_name_en}</span>
                      )}
                      <code className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                        ?school={activeRequest.subdomain}
                      </code>
                    </div>
                  </div>
                </div>
                {statusBadge(activeRequest.status)}
              </div>

              {/* Detail Body */}
              <div className="flex-1 space-y-5 p-5 text-sm">
                {/* Requester Metadata Grid */}
                <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background/50 p-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] font-medium text-muted-foreground">ผู้ส่งคำขอ</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {activeRequest.requester_username || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-muted-foreground">อีเมลผู้ส่ง</dt>
                    <dd className="mt-0.5 truncate font-medium text-foreground">
                      {activeRequest.requester_email || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-muted-foreground">เบอร์ติดต่อ</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {activeRequest.phone || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-muted-foreground">อีเมลโรงเรียน</dt>
                    <dd className="mt-0.5 truncate font-medium text-foreground">
                      {activeRequest.email || "—"}
                    </dd>
                  </div>
                </dl>

                {activeRequest.address && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">ที่อยู่</p>
                    <p className="mt-1 text-sm text-foreground">{activeRequest.address}</p>
                  </div>
                )}

                {activeRequest.reason && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">
                      เหตุผล / รายละเอียดเพิ่มเติม
                    </p>
                    <p className="mt-1 whitespace-pre-wrap rounded-lg border border-border bg-background/50 p-3 text-sm text-foreground">
                      {activeRequest.reason}
                    </p>
                  </div>
                )}

                {/* Requested Modules */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    โมดูลที่ขอเปิดใช้งาน
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {MODULE_DEFINITIONS.map((mod) => {
                      const enabled =
                        (activeRequest.requested_modules || DEFAULT_ENABLED_MODULES)[
                          mod.key
                        ] !== false;
                      return (
                        <div
                          key={mod.key}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                            enabled
                              ? "border-border bg-background text-foreground"
                              : "border-transparent bg-muted/40 text-subtle-foreground line-through"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              enabled ? "bg-teal-600 dark:bg-teal-400" : "bg-border-strong"
                            }`}
                          />
                          <span className="truncate font-medium">{mod.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {activeRequest.review_note && (
                  <div className="rounded-xl border border-amber-300/70 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:text-amber-200">
                    <span className="font-semibold">หมายเหตุการพิจารณา:</span>{" "}
                    {activeRequest.review_note}
                  </div>
                )}

                <p className="font-mono text-[11px] text-subtle-foreground">
                  ส่งเมื่อ: {new Date(activeRequest.created_at).toLocaleString("th-TH")}
                </p>
              </div>

              {/* Sticky Review Footer */}
              {activeRequest.status === "pending" && (
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border bg-muted/30 px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => onReview(activeRequest, "denied")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/15 dark:border-rose-900 dark:text-rose-300"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>ไม่อนุมัติ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onReview(activeRequest, "approved")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Check className="h-4 w-4" />
                    <span>อนุมัติและสร้างโรงเรียน</span>
                  </button>
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
}
