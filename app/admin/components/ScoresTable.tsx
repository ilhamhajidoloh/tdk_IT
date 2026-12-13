"use client";

import { useMemo } from "react";
import { type DBSubject, type DBGrade } from "./types";
import PaginationBar, { usePagination } from "./PaginationBar";

export interface ScoresTableStudent {
  id: string;
  student_id: string;
  name: string;
}

export function gradeInfo(percent: number) {
  if (percent >= 95)
    return {
      letter: "A+",
      color: "text-emerald-700 dark:text-emerald-300",
      badge:
        "bg-emerald-200 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-400/40",
    };
  if (percent >= 80)
    return {
      letter: "A",
      color: "text-emerald-600 dark:text-emerald-400",
      badge:
        "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
    };
  if (percent >= 75)
    return {
      letter: "B+",
      color: "text-green-600 dark:text-green-400",
      badge:
        "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-300 border-green-200 dark:border-green-500/30",
    };
  if (percent >= 70)
    return {
      letter: "B",
      color: "text-teal-600 dark:text-teal-400",
      badge:
        "bg-teal-100 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30",
    };
  if (percent >= 65)
    return {
      letter: "C+",
      color: "text-sky-600 dark:text-sky-400",
      badge:
        "bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
    };
  if (percent >= 60)
    return {
      letter: "C",
      color: "text-blue-600 dark:text-blue-400",
      badge:
        "bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30",
    };
  if (percent >= 55)
    return {
      letter: "D+",
      color: "text-yellow-600 dark:text-yellow-400",
      badge:
        "bg-yellow-100 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-500/30",
    };
  if (percent >= 50)
    return {
      letter: "D",
      color: "text-orange-600 dark:text-orange-400",
      badge:
        "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30",
    };
  return {
    letter: "F",
    color: "text-rose-600 dark:text-rose-400",
    badge:
      "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
  };
}

interface ScoresTableProps {
  students: ScoresTableStudent[];
  subjects: DBSubject[];
  findGrade: (studentCode: string, subjectName: string) => DBGrade | undefined;
  includeActivityInSum: boolean;
  defaultMaxPerPart?: number;
  totalColumnLabel?: string;
  showSubjectSubtitles?: boolean;
}

/**
 * Shared classroom scores matrix used by StudentScoresTab and YearlyAverageTab.
 * Features sticky header, 48px rows, >=80/<60 semantic cell shading with numeric labels,
 * a legend bar, and a tfoot class-average summary row.
 */
export default function ScoresTable({
  students,
  subjects,
  findGrade,
  includeActivityInSum,
  defaultMaxPerPart = 50,
  totalColumnLabel = "รวม",
  showSubjectSubtitles = false,
}: ScoresTableProps) {
  const pagination = usePagination(students, 10);

  const summary = useMemo(() => {
    const subjectAverages = subjects.map((su) => {
      const mMax = Number(su.midterm_max_score) || defaultMaxPerPart;
      const fMax = Number(su.final_max_score) || defaultMaxPerPart;
      const max = mMax + fMax;
      let sum = 0;
      let count = 0;
      for (const s of students) {
        const g = findGrade(s.student_id, su.name);
        if (g) {
          sum += (g.midterm_score ?? 0) + (g.final_score ?? 0);
          count += 1;
        }
      }
      const avg = count > 0 ? sum / count : null;
      const avgPct = avg !== null && max > 0 ? (avg / max) * 100 : null;
      return { subjectId: su.id, avg, max, avgPct };
    });

    let classTotalScore = 0;
    let classTotalMax = 0;
    for (const s of students) {
      for (const su of subjects) {
        if (su.subject_type === "activity" && !includeActivityInSum) continue;
        const g = findGrade(s.student_id, su.name);
        const mMax = Number(su.midterm_max_score) || defaultMaxPerPart;
        const fMax = Number(su.final_max_score) || defaultMaxPerPart;
        classTotalScore += (g?.midterm_score ?? 0) + (g?.final_score ?? 0);
        classTotalMax += mMax + fMax;
      }
    }

    const avgTotalScore = students.length > 0 ? classTotalScore / students.length : 0;
    const avgTotalMax = students.length > 0 ? classTotalMax / students.length : 0;
    const avgClassPct = classTotalMax > 0 ? (classTotalScore / classTotalMax) * 100 : 0;

    return { subjectAverages, avgTotalScore, avgTotalMax, avgClassPct };
  }, [students, subjects, findGrade, includeActivityInSum, defaultMaxPerPart]);

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--status-ok-soft)] border border-[var(--status-ok)]/40" />
            <span>≥ 80% (ดีมาก)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--status-danger-soft)] border border-[var(--status-danger)]/40" />
            <span>&lt; 60% (ต่ำกว่าเกณฑ์)</span>
          </span>
        </div>
        <span className="tabular-nums">ทั้งหมด {students.length} คน · {subjects.length} วิชา</span>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] overflow-hidden">
        <div className="overflow-x-auto max-h-[65vh]">
          <table className="led w-full text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-[var(--surface-canvas)] text-[var(--ink-muted)] border-b border-[var(--border-hairline)] lbl">
              <tr>
                <th className="px-3 py-3 text-center font-semibold w-10">#</th>
                <th className="px-3 py-3 font-semibold min-w-[160px] text-left">
                  ชื่อ-สกุล
                </th>
                {subjects.map((su) => (
                  <th
                    key={su.id}
                    className="px-3 py-3 text-right font-semibold min-w-[90px] whitespace-nowrap"
                  >
                    <div>{su.name}</div>
                    {showSubjectSubtitles && (su.name_rumi || su.name_jawi) && (
                      <div className="text-[10px] font-medium text-[var(--ink-muted)]">
                        {[su.name_rumi, su.name_jawi].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </th>
                ))}
                <th className="px-3 py-3 text-right font-semibold min-w-[96px]">
                  {totalColumnLabel}
                </th>
                <th className="px-3 py-3 text-right font-semibold w-24">เฉลี่ย %</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-hairline)]">
              {pagination.paginatedItems.map((s, idx) => {
                const rowNum =
                  pagination.perPage === 0
                    ? idx + 1
                    : (pagination.currentPage - 1) * pagination.perPage + idx + 1;
                let totalScore = 0;
                let totalMax = 0;
                subjects.forEach((su) => {
                  if (su.subject_type === "activity" && !includeActivityInSum) return;
                  const g = findGrade(s.student_id, su.name);
                  totalScore += (g?.midterm_score ?? 0) + (g?.final_score ?? 0);
                  totalMax +=
                    (Number(su.midterm_max_score) || defaultMaxPerPart) +
                    (Number(su.final_max_score) || defaultMaxPerPart);
                });
                const pct = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;
                const info = gradeInfo(pct);

                return (
                  <tr
                    key={s.id}
                    className="h-12 hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <td className="px-3 py-2 text-center text-[var(--ink-muted)] text-xs tabular-nums">
                      {rowNum}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[var(--ink)] text-xs">
                        {s.name}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] font-mono">
                        {s.student_id}
                      </div>
                    </td>
                    {subjects.map((su) => {
                      const g = findGrade(s.student_id, su.name);
                      const mMax = Number(su.midterm_max_score) || defaultMaxPerPart;
                      const fMax = Number(su.final_max_score) || defaultMaxPerPart;
                      const max = mMax + fMax;
                      if (!g) {
                        return (
                          <td
                            key={su.id}
                            className="px-3 py-2 num text-xs text-[var(--ink-muted)]"
                          >
                            —
                          </td>
                        );
                      }
                      const sum = (g.midterm_score ?? 0) + (g.final_score ?? 0);
                      const cellPct = max > 0 ? (sum / max) * 100 : 0;
                      const cellTone =
                        cellPct >= 80
                          ? "bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
                          : cellPct < 60
                          ? "bg-[var(--status-danger-soft)] text-[var(--status-danger)]"
                          : "text-[var(--ink)]";

                      return (
                        <td
                          key={su.id}
                          className={`px-3 py-2 num text-xs font-semibold ${cellTone}`}
                        >
                          {sum}/{max}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 num text-xs font-bold text-[var(--ink)]">
                      {totalScore}/{totalMax}
                    </td>
                    <td className="px-3 py-2 num">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${info.badge}`}
                      >
                        {pct.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Summary Footer Row */}
            <tfoot className="bg-[var(--surface-canvas)] border-t-2 border-[var(--border-hairline)]">
              <tr className="h-12 font-semibold text-xs text-[var(--ink)]">
                <td className="px-3 py-2 text-center text-[var(--ink-muted)]">—</td>
                <td className="px-3 py-2 font-bold text-[var(--ink)]">
                  ค่าเฉลี่ยทั้งห้อง
                </td>
                {summary.subjectAverages.map((sa) => (
                  <td
                    key={sa.subjectId}
                    className={`px-3 py-2 num ${
                      sa.avgPct === null
                        ? "text-[var(--ink-muted)]"
                        : sa.avgPct >= 80
                        ? "text-[var(--status-ok)]"
                        : sa.avgPct < 60
                        ? "text-[var(--status-danger)]"
                        : "text-[var(--ink)]"
                    }`}
                  >
                    {sa.avg !== null ? `${sa.avg.toFixed(1)}/${sa.max}` : "—"}
                  </td>
                ))}
                <td className="px-3 py-2 num font-bold">
                  {summary.avgTotalScore.toFixed(1)}/{summary.avgTotalMax.toFixed(0)}
                </td>
                <td className="px-3 py-2 num font-bold text-[var(--accent)]">
                  {summary.avgClassPct.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Mobile Card Stack (preserved) */}
      <div className="space-y-3 md:hidden">
        {pagination.paginatedItems.map((student, index) => {
          const rowNum =
            pagination.perPage === 0
              ? index + 1
              : (pagination.currentPage - 1) * pagination.perPage + index + 1;
          let totalScore = 0;
          let totalMax = 0;
          const subjectScores = subjects.map((subject) => {
            const grade = findGrade(student.student_id, subject.name);
            const max =
              (Number(subject.midterm_max_score) || defaultMaxPerPart) +
              (Number(subject.final_max_score) || defaultMaxPerPart);
            const score = grade
              ? (grade.midterm_score ?? 0) + (grade.final_score ?? 0)
              : null;
            if (subject.subject_type !== "activity" || includeActivityInSum) {
              totalScore += score ?? 0;
              totalMax += max;
            }
            return { subject, score, max };
          });
          const percent = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;
          return (
            <article
              key={student.id}
              className="surface-card space-y-3 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-bold text-[var(--ink)]">
                    {student.name}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] font-mono">
                    {student.student_id}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                  {rowNum}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 border-y border-[var(--border-hairline)] py-3 text-center">
                <div>
                  <div className="lbl">{totalColumnLabel}</div>
                  <div className="font-bold text-[var(--ink)] tabular-nums">
                    {totalScore}/{totalMax}
                  </div>
                </div>
                <div>
                  <div className="lbl">เฉลี่ย</div>
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${gradeInfo(percent).badge}`}
                  >
                    {percent.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                {subjectScores.map(({ subject, score, max }) => {
                  const pct = score !== null && max > 0 ? (score / max) * 100 : null;
                  return (
                    <div
                      key={subject.id}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="min-w-0 truncate text-[var(--ink-muted)]">
                        {subject.name}
                      </span>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          pct === null
                            ? "text-[var(--ink-muted)]"
                            : pct >= 80
                            ? "text-[var(--status-ok)]"
                            : pct < 60
                            ? "text-[var(--status-danger)]"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {score === null ? "—" : `${score}/${max}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-4">
        <PaginationBar
          totalItems={pagination.totalItems}
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          perPage={pagination.perPage}
          onPageChange={pagination.setCurrentPage}
          onPerPageChange={pagination.setPerPage}
          unitLabel="คน"
        />
      </div>
    </div>
  );
}
