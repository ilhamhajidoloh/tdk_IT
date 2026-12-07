"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Key,
  Mail,
  MapPin,
  Phone,
  Power,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { getSchoolLogoUrl } from "../../components/SchoolBrand";
import {
  MODULE_DEFINITIONS,
  type AdminUser,
  type EnabledModules,
  type School,
} from "./types";

interface SchoolInspectorDrawerProps {
  school: School | null;
  admins: AdminUser[];
  copiedSubdomain: string | null;
  togglingModuleKey: string | null;
  onClose: () => void;
  onCopySubdomain: (subdomain: string) => void;
  onEditSchool: (school: School) => void;
  onToggleActive: (school: School) => void;
  onToggleModule: (school: School, key: keyof EnabledModules, nextValue: boolean) => void;
  onDeleteSchool: (school: School) => void;
  onAddAdmin: (schoolId: string) => void;
  onEditAdmin: (admin: AdminUser) => void;
  onDeleteAdmin: (admin: AdminUser) => void;
}

export default function SchoolInspectorDrawer({
  school,
  admins,
  copiedSubdomain,
  togglingModuleKey,
  onClose,
  onCopySubdomain,
  onEditSchool,
  onToggleActive,
  onToggleModule,
  onDeleteSchool,
  onAddAdmin,
  onEditAdmin,
  onDeleteAdmin,
}: SchoolInspectorDrawerProps) {
  if (!school) return null;

  const schoolAdmins = admins.filter(
    (a) => a.school_id === school.id && a.role === "admin"
  );
  const hasVillage = Boolean(
    school.village_thai || school.village_rumi || school.village_jawi
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            {school.logo_drive_file_id || school.logo_url ? (
              <img
                src={getSchoolLogoUrl(school.logo_drive_file_id, school.logo_url)}
                alt={school.name}
                className="h-11 w-11 shrink-0 rounded-xl border border-border bg-white object-cover p-0.5"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-base font-bold text-muted-foreground">
                {school.name.trim().charAt(0) || "S"}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-foreground">
                  {school.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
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
              </div>
              {school.name_en && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {school.name_en}
                </p>
              )}
              {school.name_jawi && (
                <p
                  dir="rtl"
                  className="font-arabic mt-0.5 truncate text-sm text-muted-foreground"
                >
                  {school.name_jawi}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="ปิดแผงรายละเอียด"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Action Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-5 py-3">
          <button
            type="button"
            onClick={() => onCopySubdomain(school.subdomain)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground hover:bg-muted"
          >
            <span>?school={school.subdomain}</span>
            {copiedSubdomain === school.subdomain ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-subtle-foreground" />
            )}
          </button>

          <Link
            href={`/home?school=${encodeURIComponent(school.subdomain)}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            <span>หน้าเว็บ</span>
          </Link>

          <button
            type="button"
            onClick={() => onEditSchool(school)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>แก้ไขข้อมูล</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Deletion Alert Banner (Only shown when requested) */}
          {school.deletion_requested && (
            <div className="rounded-xl border border-rose-300 bg-rose-500/10 p-4 dark:border-rose-900">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                    โรงเรียนนี้มีคำขอลบถาวรจากแอดมิน
                  </p>
                  <p className="mt-1 text-xs text-rose-700/90 dark:text-rose-300/80">
                    การลบจะลบข้อมูลนักเรียน ครู คะแนน และไฟล์ที่เกี่ยวข้องทั้งหมดอย่างถาวร
                  </p>
                  <button
                    type="button"
                    onClick={() => onDeleteSchool(school)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ยืนยันลบโรงเรียนถาวร</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Contact & Village Info */}
          <section className="space-y-2.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              ข้อมูลสถานศึกษา
            </h3>
            <div className="divide-y divide-border rounded-xl border border-border bg-background/50 text-sm">
              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <Phone className="h-4 w-4 shrink-0 text-subtle-foreground" />
                <span className="text-foreground">{school.phone || "ไม่ระบุเบอร์โทร"}</span>
              </div>
              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <Mail className="h-4 w-4 shrink-0 text-subtle-foreground" />
                <span className="truncate text-foreground">{school.email || "ไม่ระบุอีเมล"}</span>
              </div>
              <div className="flex items-start gap-3 px-3.5 py-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-subtle-foreground" />
                <span className="text-foreground">{school.address || "ไม่ระบุที่อยู่"}</span>
              </div>
              {hasVillage && (
                <div className="px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    ชื่อหมู่บ้าน (ใบเกรด ปอ.6)
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground">
                    {school.village_thai && <span>ไทย: {school.village_thai}</span>}
                    {school.village_rumi && <span>รูมี: {school.village_rumi}</span>}
                    {school.village_jawi && (
                      <span dir="rtl" className="font-arabic text-sm">
                        {school.village_jawi}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Live Module Switches */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                โมดูลที่เปิดใช้งาน
              </h3>
              <span className="text-[11px] text-muted-foreground">
                สลับเปิด-ปิดได้ทันที
              </span>
            </div>
            <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
              {MODULE_DEFINITIONS.map((mod) => {
                const isOn = school.enabled_modules?.[mod.key] !== false;
                const isSaving = togglingModuleKey === `${school.id}:${mod.key}`;
                return (
                  <div
                    key={mod.key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{mod.label}</p>
                      <p className="truncate text-xs text-muted-foreground">{mod.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      disabled={isSaving}
                      onClick={() => onToggleModule(school, mod.key, !isOn)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                        isOn ? "bg-teal-600 dark:bg-teal-500" : "bg-border-strong"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          isOn ? "translate-x-4.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Assigned Admins */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                แอดมินประจำโรงเรียน ({schoolAdmins.length})
              </h3>
              <button
                type="button"
                onClick={() => onAddAdmin(school.id)}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>เพิ่มแอดมิน</span>
              </button>
            </div>

            {schoolAdmins.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-xs text-muted-foreground">
                ยังไม่มีบัญชีแอดมินสำหรับโรงเรียนนี้
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
                {schoolAdmins.map((admin) => (
                  <div
                    key={admin.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-semibold text-foreground">
                        {admin.username}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {admin.email || "ไม่มีอีเมลผูกไว้"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditAdmin(admin)}
                        title="แก้ไข / รีเซ็ตรหัสผ่าน"
                        className="rounded-md border border-border bg-card p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Key className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAdmin(admin)}
                        title="ลบแอดมิน"
                        className="rounded-md border border-border bg-card p-1.5 text-muted-foreground hover:border-rose-300 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Status & Danger Controls */}
          <section className="space-y-2.5 border-t border-border pt-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              การควบคุมสถานะ
            </h3>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {school.is_active ? "ปิดใช้งานโรงเรียนชั่วคราว" : "เปิดใช้งานโรงเรียนอีกครั้ง"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {school.is_active
                    ? "ระงับการเข้าถึงหน้าเว็บและระบบภายในของโรงเรียนนี้"
                    : "คืนสิทธิ์การเข้าใช้งานหน้าเว็บและระบบทั้งหมด"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleActive(school)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  school.is_active
                    ? "border-rose-200 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:border-rose-900 dark:text-rose-300"
                    : "border-emerald-200 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:border-emerald-900 dark:text-emerald-300"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{school.is_active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</span>
              </button>
            </div>
            {!school.deletion_requested && (
              <p className="text-[11px] text-subtle-foreground">
                หมายเหตุ: การลบโรงเรียนถาวรจะเปิดให้ดำเนินการเฉพาะเมื่อแอดมินโรงเรียนส่งคำขอลบจากระบบเท่านั้น
              </p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
