"use client";

import { useState } from "react";
import { CheckCircle2, Clock } from "lucide-react";
import {
  findGrade,
  type DBStudent,
  type DBSubject,
  type DBGrade,
  type DBClassroom,
  type ScheduleEntry,
  type Tab,
  getScoreState,
  isCombinedSubject,
  needsScorePart,
} from "../types";
import { formatThaiDate } from "../../../lib/format";
import LoadError from "../LoadError";

interface DashboardTabProps {
  mySubjects: DBSubject[];
  students: DBStudent[];
  classrooms: DBClassroom[];
  grades: DBGrade[];
  term: string;
  isGradingActive: boolean;
  settingsStartDate: string;
  settingsEndDate: string;
  myScheduleEntries: ScheduleEntry[];
  scheduleFailed: boolean;
  onRetrySchedule: () => void;
  setActiveTab: (tab: Tab) => void;
  /** Opens a class-based view with this subject and classroom chosen. */
  onOpenClass: (tab: Tab, subjectId: string, classroomId: string) => void;
}

const PENDING_PREVIEW = 5;

const actionClass =
  "inline-flex items-center justify-center min-h-11 md:min-h-9 px-3 rounded-lg border border-border bg-card text-sm font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer";

/** One line telling how long scores can still be entered, in Thai local dates. */
function deadlineText(isGradingActive: boolean, start: string, end: string) {
  if (!end) return "ยังไม่ได้กำหนดช่วงรับคะแนน";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  if (!isGradingActive) {
    return start && today < start.slice(0, 10)
      ? `ยังไม่เปิดรับคะแนน · เปิดวันที่ ${formatThaiDate(start)}`
      : `ปิดรับคะแนนแล้วเมื่อสิ้นวันที่ ${formatThaiDate(end)}`;
  }
  const days = Math.round((Date.parse(end.slice(0, 10)) - Date.parse(today)) / 86_400_000);
  return days <= 0
    ? "ปิดรับคะแนนสิ้นวันนี้"
    : `เหลือ ${days} วันก่อนปิดรับคะแนน (สิ้นวันที่ ${formatThaiDate(end)})`;
}

export default function DashboardTab({
  mySubjects,
  students,
  classrooms,
  grades,
  term,
  isGradingActive,
  settingsStartDate,
  settingsEndDate,
  myScheduleEntries,
  scheduleFailed,
  onRetrySchedule,
  setActiveTab,
  onOpenClass,
}: DashboardTabProps) {
  const [showAllPending, setShowAllPending] = useState(false);

  // One entry per subject and classroom, shared by the pending list and the subject list.
  const subjectRooms = mySubjects.map((subject) => ({
    subject,
    rooms: classrooms
      .filter((c) => subject.classroom_ids?.includes(c.id))
      .map((classroom) => {
        const classStudents = students.filter((st) => st.classroom_id === classroom.id);
        const studentGrades = classStudents.map((st) =>
          findGrade(grades, st.student_id, subject.name, term)
        );
        const total = classStudents.length;
        const complete = studentGrades.filter((g) => getScoreState(g, subject) === "complete").length;
        const midterm = studentGrades.filter((g) => g?.midterm_score != null).length;
        const final = studentGrades.filter((g) => g?.final_score != null).length;
        const requiresFinal = !isCombinedSubject(subject) && needsScorePart(subject, "final");
        return {
          classroom,
          total,
          complete,
          breakdown: requiresFinal ? `เก็บ ${midterm}/${total} · สอบ ${final}/${total}` : `คะแนน ${midterm}/${total}`,
          collectsScores: !subject.score_disabled_classroom_ids?.includes(classroom.id),
        };
      }),
  }));

  const scoreRooms = subjectRooms.flatMap(({ subject, rooms }) =>
    rooms.filter((r) => r.collectsScores).map((r) => ({ ...r, subject }))
  );
  const expected = scoreRooms.reduce((sum, r) => sum + r.total, 0);
  const entered = scoreRooms.reduce((sum, r) => sum + r.complete, 0);
  const pending = scoreRooms
    .filter((r) => r.complete < r.total)
    .sort((a, b) => b.total - b.complete - (a.total - a.complete));
  const visiblePending = showAllPending ? pending : pending.slice(0, PENDING_PREVIEW);

  const roomCount = new Set(subjectRooms.flatMap(({ rooms }) => rooms.map((r) => r.classroom.id))).size;
  const studentCount = students.filter((st) =>
    mySubjects.some((s) => s.classroom_ids?.includes(st.classroom_id ?? ""))
  ).length;

  const now = new Date();
  const todaySchedule = myScheduleEntries
    .filter((entry) => Number(entry.day_of_week) === now.getDay())
    .sort((a, b) => Number(a.period_no) - Number(b.period_no));
  const todayLabel = now.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-10 motion-panel-in">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-x-8 gap-y-10">
        {/* 1. Today */}
        <section aria-labelledby="dash-today" className="lg:col-span-2 space-y-3 min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="dash-today" className="text-base font-semibold text-foreground">
              คาบสอนวันนี้
              <span className="ml-2 text-xs font-medium text-muted-foreground">{todayLabel}</span>
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab("schedule")}
              className="shrink-0 min-h-11 md:min-h-0 text-sm font-semibold text-primary hover:opacity-80 cursor-pointer"
            >
              ดูตารางทั้งหมด
            </button>
          </div>

          {scheduleFailed ? (
            <LoadError title="โหลดตารางสอนไม่สำเร็จ" onRetry={onRetrySchedule} />
          ) : todaySchedule.length === 0 ? (
            <p className="border-y border-border py-4 text-sm text-muted-foreground">วันนี้ไม่มีคาบสอน</p>
          ) : (
            <ul className="border-y border-border divide-y divide-border">
              {todaySchedule.map((entry, idx) => {
                const subject = mySubjects.find((s) => s.id === entry.subject_id);
                return (
                  <li key={entry.id || idx} className="py-3 space-y-2">
                    <div className="flex gap-3">
                      <div className="w-16 shrink-0 tabular-nums">
                        <div className="text-sm font-semibold text-foreground">{entry.start_time}</div>
                        <div className="text-xs text-muted-foreground">คาบ {entry.period_no}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground">{entry.subject_name}</div>
                        <div className="text-xs text-muted-foreground">
                          ห้อง {entry.classroom_name} · ถึง {entry.end_time} น.
                        </div>
                      </div>
                    </div>
                    {subject && (
                      <div className="flex gap-2 pl-19">
                        <button type="button" onClick={() => onOpenClass("attendance", entry.subject_id, entry.classroom_id)} className={actionClass}>
                          เช็คชื่อ
                        </button>
                        {!subject.score_disabled_classroom_ids?.includes(entry.classroom_id) && (
                          <button type="button" onClick={() => onOpenClass("enter", entry.subject_id, entry.classroom_id)} className={actionClass}>
                            กรอกคะแนน
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 2. What is still missing, with the deadline that applies to it */}
        <section aria-labelledby="dash-pending" className="lg:col-span-3 space-y-3 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 id="dash-pending" className="text-base font-semibold text-foreground">งานค้าง</h2>
            {expected > 0 && (
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                กรอกครบ {entered}/{expected} รายการ
              </span>
            )}
          </div>
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="w-4 h-4 shrink-0 text-muted-foreground" />
            {deadlineText(isGradingActive, settingsStartDate, settingsEndDate)}
          </p>

          {expected === 0 ? (
            <p className="border-y border-border py-4 text-sm text-muted-foreground">ยังไม่มีคะแนนที่ต้องกรอกในเทอมนี้</p>
          ) : pending.length === 0 ? (
            <p className="flex items-center gap-2 border-y border-border py-4 text-sm font-semibold text-foreground">
              <CheckCircle2 className="w-4 h-4 text-status-ok" />
              กรอกคะแนนครบทุกห้องแล้ว
            </p>
          ) : (
            <ul className="ui-card divide-y divide-border">
              {visiblePending.map((r) => (
                <li key={`${r.subject.id}-${r.classroom.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">
                      {r.subject.name} · ห้อง {r.classroom.name}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      เหลือ {r.total - r.complete} คน · {r.breakdown}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenClass("enter", r.subject.id, r.classroom.id)}
                    className={`${actionClass} shrink-0`}
                  >
                    {isGradingActive ? "กรอกคะแนน" : "ดูคะแนน"}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pending.length > PENDING_PREVIEW && (
            <button
              type="button"
              onClick={() => setShowAllPending((v) => !v)}
              aria-expanded={showAllPending}
              className="min-h-11 md:min-h-0 text-sm font-semibold text-primary hover:opacity-80 cursor-pointer"
            >
              {showAllPending ? "แสดงน้อยลง" : `แสดงอีก ${pending.length - PENDING_PREVIEW} ห้อง`}
            </button>
          )}
        </section>
      </div>

      {/* 3. Subjects */}
      <section aria-labelledby="dash-subjects" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id="dash-subjects" className="text-base font-semibold text-foreground">รายวิชา</h2>
          {mySubjects.length > 0 && (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {mySubjects.length} วิชา · {roomCount} ห้อง · {studentCount} คน
            </span>
          )}
        </div>

        {mySubjects.length === 0 ? (
          <p className="border-y border-border py-4 text-sm text-muted-foreground">
            ยังไม่มีวิชาที่คุณสอนถูกกำหนดให้มีการเก็บคะแนนในภาคเรียนนี้
          </p>
        ) : (
          <div className="ui-card divide-y divide-border">
            {subjectRooms.map(({ subject, rooms }) => (
              <div key={subject.id} className="px-4 py-4">
                <h3 className="text-sm font-semibold text-foreground">
                  {subject.name}
                  <span className="ml-2 text-xs font-medium text-muted-foreground">
                    {subject.subject_type === "activity" ? "กิจกรรม" : `${Number(subject.credit_hours) || 1} หน่วยกิต`}
                  </span>
                </h3>
                <ul className="mt-1">
                  {rooms.map(({ classroom, total, complete, collectsScores }) => (
                    <li key={classroom.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2">
                      <div className="text-sm text-foreground">
                        ห้อง {classroom.name}
                        <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                          {collectsScores ? `กรอกครบ ${complete}/${total} คน` : `${total} คน · ไม่เก็บคะแนน`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {collectsScores && (
                          <button type="button" onClick={() => onOpenClass("enter", subject.id, classroom.id)} className={actionClass}>
                            คะแนน
                          </button>
                        )}
                        <button type="button" onClick={() => onOpenClass("attendance", subject.id, classroom.id)} className={actionClass}>
                          เช็คชื่อ
                        </button>
                        <button type="button" onClick={() => onOpenClass("evaluate", subject.id, classroom.id)} className={actionClass}>
                          ประเมินคุณลักษณะ
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
