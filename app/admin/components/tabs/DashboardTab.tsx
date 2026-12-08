"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Settings,
} from "lucide-react";
import {
  type DBUser,
  type DBStudent,
  type DBClassroom,
  type DBSubject,
  type SchedulePeriod,
  type SystemSetting,
  type Tab,
} from "../types";
import { formatThaiDateRange } from "../../../lib/format";
import { getClassroomName } from "@/app/lib/classroom";

interface GradeStatusRow {
  subject_id: string | number;
  subject_name: string;
  teacher_id?: string | null;
  teacher_name?: string | null;
  classroom_id?: string | number | null;
  classroom_name?: string | null;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
  total_students: number | string;
  graded_students: number | string;
}

interface CalendarEventItem {
  id: string | number;
  title: string;
  description?: string | null;
  event_date: string;
  event_type?: string | null;
}

interface DashboardTabProps {
  adminYear: string | number;
  adminTerm: string | number;
  users: DBUser[];
  students: DBStudent[];
  classrooms: DBClassroom[];
  subjectsList: DBSubject[];
  schedulePeriods: SchedulePeriod[];
  settingsList: SystemSetting[];
  startDate: string;
  endDate: string;
  isGradingActive: boolean;
  navItems: { key: Tab; label: string; sub: string; icon: string }[];
  setActiveTab: (tab: Tab) => void;
  token?: string | null;
  selectedSettingId?: number | string | null;
  selectedSchoolId?: string | null;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  holiday: "วันหยุด",
  exam: "สอบ",
  activity: "กิจกรรม",
  academic: "วิชาการ",
};

export default function DashboardTab({
  adminYear,
  adminTerm,
  users,
  students,
  classrooms,
  subjectsList,
  schedulePeriods,
  settingsList,
  startDate,
  endDate,
  isGradingActive,
  navItems,
  setActiveTab,
  token,
  selectedSettingId,
  selectedSchoolId,
}: DashboardTabProps) {
  const [gradeState, setGradeState] = useState<{
    key: string | null;
    rows: GradeStatusRow[];
  }>({ key: null, rows: [] });
  const [eventsState, setEventsState] = useState<{
    key: string | null;
    items: CalendarEventItem[];
  }>({ key: null, items: [] });

  const allowedTabKeys = useMemo(
    () => new Set(navItems.map((item) => item.key)),
    [navItems]
  );

  // Resolve active settingId (either passed in or matched by adminYear + adminTerm)
  const effectiveSettingId = useMemo(() => {
    if (selectedSettingId) return selectedSettingId;
    const matched = settingsList.find(
      (s) =>
        String(s.academic_year) === String(adminYear) &&
        String(s.term) === String(adminTerm)
    );
    return matched?.id ?? settingsList[0]?.id ?? null;
  }, [selectedSettingId, settingsList, adminYear, adminTerm]);

  const gradeRequestKey =
    token && effectiveSettingId ? String(effectiveSettingId) : null;
  const gradeLoading = Boolean(
    gradeRequestKey && gradeState.key !== gradeRequestKey
  );
  const gradeRows = useMemo(
    () =>
      gradeRequestKey && gradeState.key === gradeRequestKey
        ? gradeState.rows
        : [],
    [gradeRequestKey, gradeState]
  );

  // Fetch grade-status summary from existing /api/grades/status endpoint
  useEffect(() => {
    if (!token || !gradeRequestKey) return;
    let cancelled = false;
    fetch(`/api/grades/status?settingId=${encodeURIComponent(gradeRequestKey)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setGradeState({
            key: gradeRequestKey,
            rows: Array.isArray(data) ? data : [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGradeState({ key: gradeRequestKey, rows: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, gradeRequestKey]);

  const eventsRequestKey = `${selectedSchoolId ?? ""}|${adminYear}`;
  const eventsLoading = eventsState.key !== eventsRequestKey;
  const upcomingEvents =
    eventsState.key === eventsRequestKey ? eventsState.items : [];

  // Fetch upcoming calendar events from existing /api/calendar-events endpoint
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (selectedSchoolId) params.set("schoolId", selectedSchoolId);
    if (adminYear) params.set("academicYear", String(adminYear));

    fetch(`/api/calendar-events?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const todayStr = new Date().toISOString().slice(0, 10);
        const upcoming = Array.isArray(data)
          ? data
              .filter(
                (ev: CalendarEventItem) =>
                  (ev.event_date || "").slice(0, 10) >= todayStr
              )
              .slice(0, 5)
          : [];
        setEventsState({ key: eventsRequestKey, items: upcoming });
      })
      .catch(() => {
        if (!cancelled) {
          setEventsState({ key: eventsRequestKey, items: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSchoolId, adminYear, eventsRequestKey]);

  // Deduplicate subject+classroom pairs (multiple teachers can share a subject)
  const gradeSummary = useMemo(() => {
    const pairMap = new Map<
      string,
      {
        key: string;
        subjectName: string;
        classroomLabel: string;
        teachers: string[];
        total: number;
        graded: number;
      }
    >();

    for (const row of gradeRows) {
      const total = Number(row.total_students) || 0;
      const graded = Number(row.graded_students) || 0;
      const key = `${row.subject_id}-${row.classroom_id ?? "none"}`;
      const existing = pairMap.get(key);
      if (existing) {
        if (row.teacher_name && !existing.teachers.includes(row.teacher_name)) {
          existing.teachers.push(row.teacher_name);
        }
        continue;
      }
      const classroomLabel = row.classroom_name
        ? getClassroomName({
            name: row.classroom_name,
            name_thai: row.classroom_name_thai,
            name_rumi: row.classroom_name_rumi,
            name_jawi: row.classroom_name_jawi,
          })
        : "ไม่ระบุห้อง";
      pairMap.set(key, {
        key,
        subjectName: row.subject_name,
        classroomLabel,
        teachers: row.teacher_name ? [row.teacher_name] : [],
        total,
        graded,
      });
    }

    const pairs = Array.from(pairMap.values()).filter((p) => p.total > 0);
    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;
    let totalSlots = 0;
    let gradedSlots = 0;

    const missingList: {
      key: string;
      subjectName: string;
      classroomLabel: string;
      teacherLabel: string;
      graded: number;
      total: number;
      pct: number;
    }[] = [];

    for (const p of pairs) {
      totalSlots += p.total;
      gradedSlots += Math.min(p.graded, p.total);
      if (p.graded >= p.total) {
        completed += 1;
      } else {
        if (p.graded > 0) inProgress += 1;
        else notStarted += 1;
        missingList.push({
          key: p.key,
          subjectName: p.subjectName,
          classroomLabel: p.classroomLabel,
          teacherLabel: p.teachers.length > 0 ? p.teachers.join(", ") : "ยังไม่ระบุครู",
          graded: p.graded,
          total: p.total,
          pct: Math.round((p.graded / p.total) * 100),
        });
      }
    }

    missingList.sort((a, b) => a.pct - b.pct);
    const overallPct =
      totalSlots > 0 ? Math.round((gradedSlots / totalSlots) * 100) : 0;

    return {
      overallPct,
      completed,
      inProgress,
      notStarted,
      totalPairs: pairs.length,
      missingList: missingList.slice(0, 8),
      totalMissing: missingList.length,
    };
  }, [gradeRows]);

  const { activeStudentCount, teacherCount, adminCount, avgPerClass } = useMemo(() => {
    const teachers = users.filter((u) => u.role === "teacher").length;
    const admins = users.filter((u) => u.role === "admin").length;
    const activeStudents = students.filter(
      (s) => !s.status || s.status === "active"
    ).length;
    const avg =
      classrooms.length > 0 ? Math.round(activeStudents / classrooms.length) : 0;

    return {
      activeStudentCount: activeStudents,
      teacherCount: teachers,
      adminCount: admins,
      avgPerClass: avg,
    };
  }, [users, students, classrooms]);

  const kpiItems: {
    label: string;
    value: number;
    unit: string;
    sub: string;
    targetTab: Tab;
  }[] = [
    {
      label: "นักเรียน",
      value: activeStudentCount,
      unit: "คน",
      sub: `ทะเบียนทั้งหมด ${students.length.toLocaleString()}`,
      targetTab: "students",
    },
    {
      label: "ครูผู้สอน",
      value: teacherCount,
      unit: "คน",
      sub: `ผู้ดูแลระบบ ${adminCount}`,
      targetTab: "users",
    },
    {
      label: "ห้องเรียน",
      value: classrooms.length,
      unit: "ห้อง",
      sub: avgPerClass > 0 ? `เฉลี่ย ~${avgPerClass} คน/ห้อง` : "ภาคเรียนปัจจุบัน",
      targetTab: "classrooms",
    },
    {
      label: "วิชาเรียน",
      value: subjectsList.length,
      unit: "วิชา",
      sub: `${schedulePeriods.length} คาบ/วัน`,
      targetTab: "subjects",
    },
  ];

  const formatShortDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
    });
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <div className="lbl uppercase">ศูนย์สั่งการประจำเทอม</div>
          <h2 className="text-xl font-bold text-[var(--ink)] tracking-tight mt-0.5">
            ปีการศึกษา {adminYear} / ภาคเรียนที่ {adminTerm}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              isGradingActive
                ? "bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
                : "bg-[var(--status-danger-soft)] text-[var(--status-danger)]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isGradingActive ? "bg-[var(--status-ok)]" : "bg-[var(--status-danger)]"
              }`}
            />
            {isGradingActive ? "เปิดกรอกคะแนน" : "ปิดกรอกคะแนน"}
          </span>

          {allowedTabKeys.has("settings") && (
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface-canvas)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--border-hairline)] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span>ตั้งค่าเทอม</span>
            </button>
          )}
        </div>
      </div>

      {/* Bento Top: Hero (2 cols) + 4 Secondary KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Hero: Grade Submission Progress (2/3 width on lg -> 8 cols, or 6 cols) */}
        <section className="lg:col-span-6 p-5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="lbl uppercase">ความคืบหน้าการส่งเกรด</div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-4xl font-bold tracking-tight text-[var(--ink)] tabular-nums">
                  {gradeLoading ? "—" : `${gradeSummary.overallPct}%`}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">
                  ของรายการคะแนนทั้งหมด ({gradeSummary.totalPairs} รายวิชา·ห้อง)
                </span>
              </div>
            </div>

            {allowedTabKeys.has("grade-status") && (
              <button
                type="button"
                onClick={() => setActiveTab("grade-status")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline border-0 bg-transparent cursor-pointer shrink-0"
              >
                <span>รายละเอียด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${gradeSummary.overallPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--ink)] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[var(--status-ok)]" />
                  ส่งแล้ว {gradeSummary.completed}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--ink)] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[var(--status-warn)]" />
                  กำลังกรอก {gradeSummary.inProgress}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[var(--status-danger)]" />
                  ยังไม่เริ่ม {gradeSummary.notStarted}
                </span>
              </div>

              <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                <CalendarDays className="w-3.5 h-3.5" />
                {formatThaiDateRange(startDate, endDate)}
              </span>
            </div>
          </div>
        </section>

        {/* 2. Secondary KPIs: Single-row big numbers, no pastel icon boxes */}
        <div className="lg:col-span-6 grid grid-cols-2 gap-3">
          {kpiItems.map((item) => {
            const canNav = allowedTabKeys.has(item.targetTab);
            return (
              <button
                key={item.label}
                type="button"
                disabled={!canNav}
                onClick={() => canNav && setActiveTab(item.targetTab)}
                className={`p-4 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-left flex flex-col justify-between transition-colors ${
                  canNav
                    ? "hover:bg-[var(--surface-2)] hover:border-[var(--border-strong)] cursor-pointer"
                    : "cursor-default"
                }`}
              >
                <div className="lbl uppercase">{item.label}</div>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-2xl sm:text-3xl font-bold text-[var(--ink)] tabular-nums">
                    {item.value.toLocaleString()}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">{item.unit}</span>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] mt-1 truncate">
                  {item.sub}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bento Bottom: Missing Grades + Upcoming Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 3. Pending / Missing Grades */}
        <section className="lg:col-span-7 p-5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">
                ค้างส่งคะแนน
                {gradeSummary.totalMissing > 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-warn-soft)] text-[var(--status-warn)] tabular-nums">
                    {gradeSummary.totalMissing}
                  </span>
                )}
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                รายวิชาที่ยังกรอกคะแนนไม่ครบตามจำนวนนักเรียน
              </p>
            </div>

            {allowedTabKeys.has("grade-status") && (
              <button
                type="button"
                onClick={() => setActiveTab("grade-status")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline border-0 bg-transparent cursor-pointer shrink-0"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>ดูทั้งหมด</span>
              </button>
            )}
          </div>

          <div className="mt-2 divide-y divide-[var(--border-hairline)]">
            {gradeLoading ? (
              <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                กำลังโหลดสถานะการส่งคะแนน...
              </div>
            ) : gradeSummary.missingList.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                ไม่มีรายวิชาค้างส่งคะแนนในภาคเรียนนี้
              </div>
            ) : (
              gradeSummary.missingList.map((row) => (
                <div
                  key={row.key}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[var(--ink)] truncate">
                      {row.subjectName}
                      <span className="text-[var(--ink-muted)] font-normal">
                        {" "}· {row.classroomLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">
                      {row.teacherLabel}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="w-20 h-1.5 rounded-full bg-[var(--border-hairline)] overflow-hidden hidden sm:block">
                      <div
                        className={`h-full ${
                          row.pct === 0
                            ? "bg-[var(--status-danger)]"
                            : "bg-[var(--status-warn)]"
                        }`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="num text-xs font-semibold text-[var(--ink)] w-14">
                      {row.graded}/{row.total}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 5. Upcoming Calendar Events */}
        <section className="lg:col-span-5 p-5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">
                ปฏิทินใกล้ถึง
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                กำหนดการที่กำลังจะมาถึงในปีการศึกษา {adminYear}
              </p>
            </div>

            {allowedTabKeys.has("calendar") && (
              <button
                type="button"
                onClick={() => setActiveTab("calendar")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline border-0 bg-transparent cursor-pointer shrink-0"
              >
                <span>ปฏิทิน</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2 divide-y divide-[var(--border-hairline)]">
            {eventsLoading ? (
              <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                กำลังโหลดปฏิทิน...
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                ไม่มีกำหนดการที่กำลังจะมาถึง
              </div>
            ) : (
              upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-2.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[var(--ink)] truncate">
                      {ev.title}
                    </div>
                    {ev.event_type && (
                      <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                        {EVENT_TYPE_LABELS[ev.event_type] || ev.event_type}
                      </div>
                    )}
                  </div>
                  <span className="num shrink-0 px-2 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--ink-muted)]">
                    {formatShortDate(ev.event_date)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
