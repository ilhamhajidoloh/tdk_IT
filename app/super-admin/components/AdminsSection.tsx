"use client";

import { useMemo, useState } from "react";
import { Key, Search, Trash2, Users, X } from "lucide-react";
import type { AdminUser, School } from "./types";

interface AdminsSectionProps {
  admins: AdminUser[];
  schools: School[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onEditAdmin: (admin: AdminUser) => void;
  onDeleteAdmin: (admin: AdminUser) => void;
  onInspectSchool: (school: School) => void;
}

type RoleFilter = "all" | "admin" | "super_admin";

export default function AdminsSection({
  admins,
  schools,
  searchQuery,
  onSearchChange,
  onEditAdmin,
  onDeleteAdmin,
  onInspectSchool,
}: AdminsSectionProps) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  const counts = useMemo(() => {
    const schoolAdmins = admins.filter((a) => a.role === "admin").length;
    const superAdmins = admins.filter((a) => a.role === "super_admin").length;
    return { all: admins.length, admin: schoolAdmins, super_admin: superAdmins };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((a) => {
      if (roleFilter !== "all" && a.role !== roleFilter) return false;
      if (!q) return true;
      return (
        a.username.toLowerCase().includes(q) ||
        (a.email && a.email.toLowerCase().includes(q)) ||
        (a.school_name && a.school_name.toLowerCase().includes(q)) ||
        (a.subdomain && a.subdomain.toLowerCase().includes(q))
      );
    });
  }, [admins, searchQuery, roleFilter]);

  const schoolById = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) map.set(s.id, s);
    return map;
  }, [schools]);

  const roleChips: { key: RoleFilter; label: string; count: number }[] = [
    { key: "all", label: "ทั้งหมด", count: counts.all },
    { key: "admin", label: "School Admin", count: counts.admin },
    { key: "super_admin", label: "Super Admin", count: counts.super_admin },
  ];

  return (
    <div className="space-y-4">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {roleChips.map((chip) => {
            const isActive = roleFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setRoleFilter(chip.key)}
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
            placeholder="ค้นหา username, อีเมล, โรงเรียน..."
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

      {/* Table */}
      {filteredAdmins.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <Users className="mx-auto h-8 w-8 text-subtle-foreground" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            ไม่พบผู้ดูแลระบบที่ค้นหา
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ลองเปลี่ยนตัวกรองบทบาทหรือล้างคำค้นหา
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">ผู้ใช้งาน</th>
                  <th className="px-4 py-3">บทบาท</th>
                  <th className="px-4 py-3">โรงเรียนที่ดูแล</th>
                  <th className="px-4 py-3">อีเมลติดต่อ</th>
                  <th className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredAdmins.map((admin) => {
                  const schoolObj = schoolById.get(admin.school_id);
                  const isSuper = admin.role === "super_admin";

                  return (
                    <tr
                      key={admin.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                              isSuper
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {admin.username.charAt(0).toUpperCase()}
                          </span>
                          <span className="font-mono text-sm font-semibold text-foreground">
                            {admin.username}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                            isSuper
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              : "bg-teal-600/10 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300"
                          }`}
                        >
                          {isSuper ? "Super Admin" : "School Admin"}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {isSuper ? (
                          <span className="text-xs font-medium text-muted-foreground">
                            ทุกโรงเรียน (Platform)
                          </span>
                        ) : schoolObj ? (
                          <button
                            type="button"
                            onClick={() => onInspectSchool(schoolObj)}
                            className="text-left hover:underline"
                          >
                            <span className="block font-medium text-foreground">
                              {admin.school_name || schoolObj.name}
                            </span>
                            {admin.subdomain && (
                              <span className="font-mono text-[11px] text-subtle-foreground">
                                ?school={admin.subdomain}
                              </span>
                            )}
                          </button>
                        ) : (
                          <div>
                            <span className="block font-medium text-foreground">
                              {admin.school_name || "ไม่ระบุ"}
                            </span>
                            {admin.subdomain && (
                              <span className="font-mono text-[11px] text-subtle-foreground">
                                ?school={admin.subdomain}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {admin.email || "—"}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {!isSuper ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditAdmin(admin)}
                              title="แก้ไข / รีเซ็ตรหัสผ่าน"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              <Key className="h-3 w-3 text-muted-foreground" />
                              <span>แก้ไข</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAdmin(admin)}
                              title="ลบแอดมิน"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:border-rose-300 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-subtle-foreground">
                            Protected
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact List */}
          <div className="divide-y divide-border md:hidden">
            {filteredAdmins.map((admin) => {
              const isSuper = admin.role === "super_admin";
              return (
                <div key={admin.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-semibold text-foreground">
                        {admin.username}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {admin.email || "—"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        isSuper
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-teal-600/10 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300"
                      }`}
                    >
                      {isSuper ? "Super Admin" : "School Admin"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-muted-foreground">
                      {isSuper
                        ? "ทุกโรงเรียน (Platform)"
                        : admin.school_name || "ไม่ระบุโรงเรียน"}
                    </span>
                    {!isSuper && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditAdmin(admin)}
                          className="rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                          title="แก้ไข"
                        >
                          <Key className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAdmin(admin)}
                          className="rounded-md border border-border bg-background p-1.5 text-rose-600 dark:text-rose-400"
                          title="ลบ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
