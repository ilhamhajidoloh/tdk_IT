"use client";

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { getSchoolLogoUrl } from "../../components/SchoolBrand";
import {
  MODULE_DEFINITIONS,
  type AdminUser,
  type ConsoleSection,
  type School,
  type SchoolRequest,
} from "./types";

interface OverviewSectionProps {
  schools: School[];
  admins: AdminUser[];
  requests: SchoolRequest[];
  onNavigate: (section: ConsoleSection, presetFilter?: string) => void;
  onInspectSchool: (school: School) => void;
  onAddAdminForSchool: (schoolId: string) => void;
  onDeleteSchool: (school: School) => void;
  onSelectRequest: (requestId: string) => void;
}

export default function OverviewSection({
  schools,
  admins,
  requests,
  onNavigate,
  onInspectSchool,
  onAddAdminForSchool,
  onDeleteSchool,
  onSelectRequest,
}: OverviewSectionProps) {
  const activeSchools = schools.filter((s) => s.is_active);
  const inactiveSchools = schools.filter((s) => !s.is_active);
  const schoolAdmins = admins.filter((a) => a.role === "admin");
  const pendingRequests = requests.filter((r) => r.status === "pending");
  const deletionSchools = schools.filter((s) => s.deletion_requested);
  const schoolsWithoutAdmin = schools.filter(
    (s) => !schoolAdmins.some((a) => a.school_id === s.id)
  );

  const attentionCount =
    pendingRequests.length + deletionSchools.length + schoolsWithoutAdmin.length;

  const moduleAdoption = MODULE_DEFINITIONS.map((mod) => {
    const enabledCount = schools.filter(
      (s) => s.enabled_modules?.[mod.key] !== false
    ).length;
    const pct = schools.length > 0 ? Math.round((enabledCount / schools.length) * 100) : 0;
    return { ...mod, enabledCount, pct };
  });

  const recentSchools = [...schools]
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Compact Hairline Metric Strip */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <button
          type="button"
          onClick={() => onNavigate("schools", "all")}
          className="group flex flex-col justify-between p-4 text-left transition-colors hover:bg-muted/50 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>โรงเรียนทั้งหมด</span>
            <Building2 className="h-4 w-4 text-subtle-foreground transition-colors group-hover:text-foreground" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              {schools.length}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {inactiveSchools.length > 0 ? `ปิด ${inactiveSchools.length}` : "ปกติทั้งหมด"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("schools", "active")}
          className="group flex flex-col justify-between border-l border-border p-4 text-left transition-colors hover:bg-muted/50 sm:p-5 lg:border-l-0"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>เปิดใช้งานอยู่</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              {activeSchools.length}
            </span>
            <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              {schools.length > 0
                ? `${Math.round((activeSchools.length / schools.length) * 100)}%`
                : "0%"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("admins")}
          className="group flex flex-col justify-between p-4 text-left transition-colors hover:bg-muted/50 sm:p-5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>แอดมินโรงเรียน</span>
            <Users className="h-4 w-4 text-subtle-foreground transition-colors group-hover:text-foreground" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              {schoolAdmins.length}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {schoolsWithoutAdmin.length > 0
                ? `ขาด ${schoolsWithoutAdmin.length} รร.`
                : "ครบทุกโรงเรียน"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("requests", "pending")}
          className="group flex flex-col justify-between border-l border-border p-4 text-left transition-colors hover:bg-muted/50 sm:p-5 lg:border-l-0"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>คำขอรอพิจารณา</span>
            <ClipboardList
              className={`h-4 w-4 ${
                pendingRequests.length > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-subtle-foreground"
              }`}
            />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              {pendingRequests.length}
            </span>
            <span
              className={`font-mono text-[11px] ${
                pendingRequests.length > 0
                  ? "font-semibold text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              }`}
            >
              {pendingRequests.length > 0 ? "ต้องตรวจสอบ →" : "ไม่มีค้าง"}
            </span>
          </div>
        </button>
      </section>

      {/* Main 2-column operational workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Attention Queue (Actionable Items) */}
        <section className="flex flex-col rounded-xl border border-border bg-card xl:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                รายการที่ต้องดำเนินการ
              </h2>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                  attentionCount > 0
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {attentionCount}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              อัปเดตตามสถานะล่าสุด
            </span>
          </div>

          {attentionCount === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600/80 dark:text-emerald-400/80" />
              <p className="mt-3 text-sm font-semibold text-foreground">
                เครือข่ายพร้อมใช้งานครบถ้วน
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                ไม่มีคำขอสร้างโรงเรียน คำขอลบ หรือโรงเรียนที่ยังขาดแอดมินในขณะนี้
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {/* Pending school creation requests */}
              {pendingRequests.map((req) => (
                <div
                  key={`req-${req.id}`}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        คำขอสร้างโรงเรียน: <span className="font-semibold">{req.school_name}</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="font-mono">?school={req.subdomain}</span> · ส่งโดย{" "}
                        {req.requester_username || req.requester_email || "ไม่ระบุ"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRequest(req.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:self-center"
                  >
                    <span>ตรวจสอบ</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {/* Deletion requested schools */}
              {deletionSchools.map((school) => (
                <div
                  key={`del-${school.id}`}
                  className="flex flex-col justify-between gap-3 bg-rose-500/[0.03] px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        มีคำขอลบโรงเรียนถาวร:{" "}
                        <span className="font-semibold text-rose-700 dark:text-rose-300">
                          {school.name}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        แอดมินโรงเรียนส่งคำขอลบแล้ว รอ Super Admin ยืนยัน
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSchool(school)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 sm:self-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ดำเนินการลบ</span>
                  </button>
                </div>
              ))}

              {/* Schools without admin */}
              {schoolsWithoutAdmin.map((school) => (
                <div
                  key={`noadmin-${school.id}`}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-1.5 flex h-2 w-2 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        ยังไม่มีแอดมินประจำโรงเรียน:{" "}
                        <button
                          type="button"
                          onClick={() => onInspectSchool(school)}
                          className="font-semibold hover:underline"
                        >
                          {school.name}
                        </button>
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        ?school={school.subdomain}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddAdminForSchool(school.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:self-center"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>สร้างแอดมิน</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Module Adoption + Recent Schools */}
        <div className="space-y-6 xl:col-span-5">
          {/* Module adoption */}
          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold text-foreground">
                การเปิดใช้งานโมดูลทั้งเครือข่าย
              </h2>
              <span className="font-mono text-xs text-muted-foreground">
                {schools.length} รร.
              </span>
            </div>
            <div className="space-y-3 p-5">
              {moduleAdoption.map((mod) => (
                <div key={mod.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{mod.label}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {mod.enabledCount}/{schools.length} ({mod.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-400"
                      style={{ width: `${mod.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Recent schools quick access */}
          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold text-foreground">
                โรงเรียนล่าสุดในระบบ
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("schools", "all")}
                className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                ดูทั้งหมด →
              </button>
            </div>
            <div className="divide-y divide-border">
              {recentSchools.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-muted-foreground">
                  ยังไม่มีโรงเรียนในระบบ
                </p>
              ) : (
                recentSchools.map((school) => (
                  <button
                    key={school.id}
                    type="button"
                    onClick={() => onInspectSchool(school)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {school.logo_drive_file_id || school.logo_url ? (
                        <img
                          src={getSchoolLogoUrl(school.logo_drive_file_id, school.logo_url)}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded-lg border border-border bg-white object-cover p-0.5"
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-bold text-muted-foreground">
                          {school.name.trim().charAt(0) || "S"}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {school.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          ?school={school.subdomain}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        school.is_active ? "bg-emerald-500" : "bg-zinc-400"
                      }`}
                      title={school.is_active ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                    />
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
