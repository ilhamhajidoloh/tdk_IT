"use client";

import { useEffect, useMemo, useState } from "react";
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
import GradeMatrix, { buildMatrix, type MatrixRow } from "../GradeMatrix";
import { Button } from "../ui";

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
  /** เปิดหน้ากรอกคะแนนของนักเรียนคนนี้ในเทอมที่แดชบอร์ดแสดงอยู่ */
  onEnterScores: (settingId: number, studentCode: string) => void;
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
  onEnterScores,
}: DashboardTabProps) {
  const [gradeState, setGradeState] = useState<{
    key: string | null;
    rows: MatrixRow[];
    failed?: boolean;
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
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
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
          setGradeState({ key: gradeRequestKey, rows: [], failed: true });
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

  const summary = useMemo(() => buildMatrix(gradeRows), [gradeRows]);

  const activeSetting = settingsList.find((x) => String(x.id) === String(effectiveSettingId));
  const termKey = activeSetting ? `${activeSetting.term}/${activeSetting.academic_year}` : `${adminTerm}/${adminYear}`;

  const headline = gradeLoading
    ? "กำลังโหลดสถานะคะแนน"
    : gradeState.failed
      ? "โหลดสถานะคะแนนไม่สำเร็จ"
      : summary.total === 0
        ? "ยังไม่มีรายการคะแนนในภาคเรียนนี้"
        : summary.notStarted > 0
          ? `ยังไม่เริ่มกรอก ${summary.notStarted} รายการ`
          : summary.inProgress > 0
            ? `เหลือกรอกต่ออีก ${summary.inProgress} รายการ`
            : "ส่งคะแนนครบแล้ว";

  const overview: { label: string; value: string; targetTab: Tab }[] = [
    { label: "นักเรียน", value: `${students.filter((s) => !s.status || s.status === "active").length.toLocaleString()} คน`, targetTab: "students" },
    { label: "ครูผู้สอน", value: `${users.filter((u) => u.role === "teacher").length.toLocaleString()} คน`, targetTab: "users" },
    { label: "ชั้นเรียน", value: `${classrooms.length} ห้อง`, targetTab: "classrooms" },
    { label: "วิชาเรียน", value: `${subjectsList.length || summary.subjects.length} วิชา`, targetTab: "subjects" },
    { label: "คาบเรียน", value: `${schedulePeriods.length} คาบต่อวัน`, targetTab: "schedule" },
  ];

  const formatShortDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  };

  const linkClass =
    "min-h-10 text-sm font-semibold text-[var(--accent)] underline underline-offset-4 border-0 bg-transparent cursor-pointer shrink-0";

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b-2 border-[var(--ink)]">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-[1.75rem] font-bold leading-snug">{headline}</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            ปีการศึกษา {adminYear} ภาคเรียนที่ {adminTerm}
            {summary.total > 0 && ` ส่งครบ ${summary.complete} จาก ${summary.total} รายการ กำลังกรอก ${summary.inProgress}`}
          </p>
          <p className="text-sm text-muted-foreground">
            {isGradingActive ? "เปิดให้กรอกคะแนน" : "ปิดการกรอกคะแนน"} ช่วง {formatThaiDateRange(startDate, endDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {allowedTabKeys.has("grade-status") && (
            <Button onClick={() => setActiveTab("grade-status")}>ดูสถานะคะแนน</Button>
          )}
          {allowedTabKeys.has("settings") && (
            <Button variant="secondary" onClick={() => setActiveTab("settings")}>
              ตั้งค่าเทอม
            </Button>
          )}
        </div>
      </header>

      {!gradeLoading && !gradeState.failed && summary.total > 0 && (
        <GradeMatrix
          rows={gradeRows}
          termKey={termKey}
          token={token}
          onEnterScores={
            allowedTabKeys.has("student-scores") && effectiveSettingId
              ? (studentCode) => onEnterScores(Number(effectiveSettingId), studentCode)
              : undefined
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <section className="lg:col-span-3 border-t-2 border-[var(--ink)] pt-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">ปฏิทินใกล้ถึง</h3>
            {allowedTabKeys.has("calendar") && (
              <button type="button" onClick={() => setActiveTab("calendar")} className={linkClass}>
                แก้ปฏิทิน
              </button>
            )}
          </div>
          <ul className="divide-y divide-[var(--border-hairline)]">
            {eventsLoading ? (
              <li className="py-6 text-sm text-muted-foreground">กำลังโหลดปฏิทิน...</li>
            ) : upcomingEvents.length === 0 ? (
              <li className="py-6 text-sm text-muted-foreground">ไม่มีกำหนดการที่กำลังจะมาถึง</li>
            ) : (
              upcomingEvents.map((ev) => (
                <li key={ev.id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold">{ev.title}</div>
                    {ev.event_type && (
                      <div className="text-xs text-muted-foreground">
                        {EVENT_TYPE_LABELS[ev.event_type] || ev.event_type}
                      </div>
                    )}
                  </div>
                  <span className="num shrink-0 font-semibold text-muted-foreground">{formatShortDate(ev.event_date)}</span>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="lg:col-span-2 border-t-2 border-[var(--ink)] pt-2">
          <h3 className="text-lg font-bold min-h-10 flex items-center">โรงเรียนตอนนี้</h3>
          <ul className="divide-y divide-[var(--border-hairline)]">
            {overview.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 py-1 text-sm min-h-11">
                <span>
                  {item.label} <b className="tabular-nums">{item.value}</b>
                </span>
                {allowedTabKeys.has(item.targetTab) && (
                  <button type="button" onClick={() => setActiveTab(item.targetTab)} className={linkClass}>
                    เปิด
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
