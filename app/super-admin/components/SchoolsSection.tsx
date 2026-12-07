"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { getSchoolLogoUrl } from "../../components/SchoolBrand";
import {
  MODULE_DEFINITIONS,
  countEnabledModules,
  type AdminUser,
  type School,
} from "./types";

export type SchoolFilter = "all" | "active" | "inactive" | "no-admin" | "deletion";

interface SchoolsSectionProps {
  schools: School[];
  admins: AdminUser[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filter: SchoolFilter;
  onFilterChange: (f: SchoolFilter) => void;
  selectedSchoolId: string | null;
  copiedSubdomain: string | null;
  onCopySubdomain: (subdomain: string) => void;
  onSelectSchool: (school: School) => void;
  onAddSchool: () => void;
}

export default function SchoolsSection({
  schools,
  admins,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  selectedSchoolId,
  copiedSubdomain,
  onCopySubdomain,
  onSelectSchool,
  onAddSchool,
}: SchoolsSectionProps) {
  const adminCountBySchool = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of admins) {
      if (a.role === "admin" && a.school_id) {
        map.set(a.school_id, (map.get(a.school_id) || 0) + 1);
      }
    }
    return map;
  }, [admins]);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let noAdmin = 0;
    let deletion = 0;
    for (const s of schools) {
      if (s.is_active) active++;
      else inactive++;
      if ((adminCountBySchool.get(s.id) || 0) === 0) noAdmin++;
      if (s.deletion_requested) deletion++;
    }
    return { all: schools.length, active, inactive, noAdmin, deletion };
  }, [schools, adminCountBySchool]);

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schools.filter((s) => {
      if (filter === "active" && !s.is_active) return false;
      if (filter === "inactive" && s.is_active) return false;
      if (filter === "no-admin" && (adminCountBySchool.get(s.id) || 0) > 0) return false;
      if (filter === "deletion" && !s.deletion_requested) return false;

      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.subdomain.toLowerCase().includes(q) ||
        (s.name_en && s.name_en.toLowerCase().includes(q)) ||
        (s.name_jawi && s.name_jawi.toLowerCase().includes(q)) ||
        (s.address && s.address.toLowerCase().includes(q))
      );
    });
  }, [schools, searchQuery, filter, adminCountBySchool]);

  const filterChips: { key: SchoolFilter; label: string; count: number; alert?: boolean }[] = [
    { key: "all", label: "ทั้งหมด", count: counts.all },
    { key: "active", label: "เปิดใช้งาน", count: counts.active },
    { key: "inactive", label: "ปิดใช้งาน", count: counts.inactive },
    { key: "no-admin", label: "ยังไม่มีแอดมิน", count: counts.noAdmin },
    { key: "deletion", label: "มีคำขอลบ", count: counts.deletion, alert: counts.deletion > 0 },
  ];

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
                    : chip.alert
                    ? "border-rose-300 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:border-rose-800 dark:text-rose-300"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? "opacity-80" : "opacity-70"
                  }`}
                >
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
            placeholder="ค้นหาชื่อไทย, รูมี, subdomain..."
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

      {/* Data Table Container */}
      {filteredSchools.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <Building2 className="mx-auto h-8 w-8 text-subtle-foreground" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            {searchQuery || filter !== "all"
              ? "ไม่พบโรงเรียนที่ตรงกับเงื่อนไข"
              : "ยังไม่มีโรงเรียนในระบบ"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {searchQuery || filter !== "all"
              ? "ลองเปลี่ยนตัวกรองหรือล้างคำค้นหา"
              : "เริ่มต้นเพิ่มโรงเรียนแรกเข้าสู่เครือข่าย TDK IT"}
          </p>
          {!searchQuery && filter === "all" && (
            <button
              type="button"
              onClick={onAddSchool}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3.5 py-2 text-xs font-semibold text-background hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มโรงเรียนใหม่</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">โรงเรียน</th>
                  <th className="px-4 py-3">Subdomain</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3">โมดูล (7)</th>
                  <th className="px-4 py-3">แอดมิน</th>
                  <th className="px-4 py-3 text-right">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredSchools.map((school) => {
                  const adminCount = adminCountBySchool.get(school.id) || 0;
                  const enabledCount = countEnabledModules(school.enabled_modules);
                  const isSelected = selectedSchoolId === school.id;

                  return (
                    <tr
                      key={school.id}
                      onClick={() => onSelectSchool(school)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-teal-600/[0.06] dark:bg-teal-400/[0.08]"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      {/* School identity */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {school.logo_drive_file_id || school.logo_url ? (
                            <img
                              src={getSchoolLogoUrl(school.logo_drive_file_id, school.logo_url)}
                              alt={school.name}
                              className="h-9 w-9 shrink-0 rounded-lg border border-border bg-white object-cover p-0.5"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-bold text-muted-foreground">
                              {school.name.trim().charAt(0) || "S"}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {school.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                              {school.name_en && (
                                <span className="truncate">{school.name_en}</span>
                              )}
                              {school.name_jawi && (
                                <span
                                  dir="rtl"
                                  className="font-arabic truncate text-subtle-foreground"
                                >
                                  {school.name_jawi}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Subdomain */}
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onCopySubdomain(school.subdomain)}
                          title="คัดลอก ?school=..."
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-foreground transition-colors hover:border-border-strong hover:bg-muted"
                        >
                          <span>{school.subdomain}</span>
                          {copiedSubdomain === school.subdomain ? (
                            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 text-subtle-foreground" />
                          )}
                        </button>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${
                              school.is_active
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                school.is_active ? "bg-emerald-500" : "bg-zinc-400"
                              }`}
                            />
                            {school.is_active ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                          </span>

                          {school.deletion_requested && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" />
                              ขอลบ
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 7-dot Module Matrix */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="flex items-center gap-1"
                            title={MODULE_DEFINITIONS.map(
                              (m) =>
                                `${m.shortLabel}: ${
                                  school.enabled_modules?.[m.key] !== false ? "เปิด" : "ปิด"
                                }`
                            ).join(" · ")}
                          >
                            {MODULE_DEFINITIONS.map((m) => {
                              const on = school.enabled_modules?.[m.key] !== false;
                              return (
                                <span
                                  key={m.key}
                                  title={`${m.label}: ${on ? "เปิดใช้งาน" : "ปิดใช้งาน"}`}
                                  className={`h-2 w-2 rounded-full ${
                                    on
                                      ? "bg-teal-600 dark:bg-teal-400"
                                      : "bg-border-strong opacity-60"
                                  }`}
                                />
                              );
                            })}
                          </div>
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {enabledCount}/{MODULE_DEFINITIONS.length}
                          </span>
                        </div>
                      </td>

                      {/* Admins count */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-xs tabular-nums ${
                            adminCount === 0
                              ? "font-semibold text-amber-700 dark:text-amber-400"
                              : "text-foreground"
                          }`}
                        >
                          {adminCount === 0 && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          )}
                          {adminCount} บัญชี
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/home?school=${encodeURIComponent(school.subdomain)}`}
                            target="_blank"
                            title="เปิดหน้าเว็บโรงเรียน"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => onSelectSchool(school)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            <span>ตรวจสอบ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact List */}
          <div className="divide-y divide-border md:hidden">
            {filteredSchools.map((school) => {
              const adminCount = adminCountBySchool.get(school.id) || 0;
              const enabledCount = countEnabledModules(school.enabled_modules);
              return (
                <button
                  key={school.id}
                  type="button"
                  onClick={() => onSelectSchool(school)}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {school.logo_drive_file_id || school.logo_url ? (
                      <img
                        src={getSchoolLogoUrl(school.logo_drive_file_id, school.logo_url)}
                        alt={school.name}
                        className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-cover p-0.5"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-sm font-bold text-muted-foreground">
                        {school.name.trim().charAt(0) || "S"}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {school.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        ?school={school.subdomain}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="font-mono tabular-nums">
                          โมดูล {enabledCount}/{MODULE_DEFINITIONS.length}
                        </span>
                        <span>·</span>
                        <span
                          className={
                            adminCount === 0 ? "font-semibold text-amber-600 dark:text-amber-400" : ""
                          }
                        >
                          แอดมิน {adminCount}
                        </span>
                        {school.deletion_requested && (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-700 dark:text-rose-300">
                            มีคำขอลบ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                      school.is_active ? "bg-emerald-500" : "bg-zinc-400"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
