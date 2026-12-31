"use client";

import { useMemo } from "react";
import { type DBSubject, type DBGrade } from "./types";
import PaginationBar, { usePagination } from "./PaginationBar";
import { assessScore, formatPercent, summarizeScores, type SubjectScore } from "@/app/lib/studentScore";
import { gradeTone } from "@/app/lib/gradeColors";

export interface ScoresTableStudent {
  id: string;
  student_id: string;
  name: string;
}

export function gradeInfo(percent: number) {
  const letter =
    percent >= 95 ? "A+"
    : percent >= 80 ? "A"
    : percent >= 75 ? "B+"
    : percent >= 70 ? "B"
    : percent >= 65 ? "C+"
    : percent >= 60 ? "C"
    : percent >= 55 ? "D+"
    : percent >= 50 ? "D"
    : "F";
  const tone = gradeTone(letter);
  return { letter, color: tone.text, badge: tone.badge };
}

/** Letter and badge for one subject; a subject without a result gets no grade. */
export function resultBadge(result: ReturnType<typeof assessScore>) {
  if (result.status === "graded") return gradeInfo(result.percent);
  return {
    letter: result.status === "pending" ? "รอคะแนน" : "—",
    badge: "border-[var(--border-hairline)] text-[var(--ink-muted)] whitespace-nowrap",
  };
}

export type ScoreRows = SubjectScore<DBSubject, DBGrade>[];

interface ScoresTableProps {
  students: ScoresTableStudent[];
  /** Columns. A student's totals come from rowsOf, which may cover more subjects. */
  subjects: DBSubject[];
  rowsOf: (studentCode: string) => ScoreRows;
  includeActivityInSum: boolean;
  defaults: { midterm: number; final: number };
  totalColumnLabel?: string;
  showSubjectSubtitles?: boolean;
}

const toneOf = (percent: number) =>
  percent >= 80
    ? "bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
    : percent < 60
    ? "bg-[var(--status-danger-soft)] text-[var(--status-danger)]"
    : "text-[var(--ink)]";

/**
 * Shared classroom scores matrix used by StudentScoresTab and YearlyAverageTab.
 * Features sticky header, 48px rows, >=80/<60 semantic cell shading with numeric labels,
 * a legend bar, and a tfoot class-average summary row.
 */
export default function ScoresTable({
  students,
  subjects,
  rowsOf,
  includeActivityInSum,
  defaults,
  totalColumnLabel = "รวม",
  showSubjectSubtitles = false,
}: ScoresTableProps) {
  const pagination = usePagination(students, 10);

  const scoresOf = (studentCode: string) => {
    const rows = rowsOf(studentCode);
    const bySubject = new Map(rows.map((row) => [row.subject.name.trim().toLowerCase(), row]));
    return {
      summary: summarizeScores(rows, defaults, { includeActivities: includeActivityInSum }),
      /** Undefined when the student does not take the subject. */
      cell: (subject: DBSubject) => {
        const row = bySubject.get(subject.name.trim().toLowerCase());
        return row ? assessScore(row.grade, row.subject, defaults) : undefined;
      },
    };
  };

  const summary = useMemo(() => {
    const all = students.map((s) => rowsOf(s.student_id));

    const subjectAverages = subjects.map((su) => {
      const key = su.name.trim().toLowerCase();
      let sum = 0, sumMax = 0, count = 0;
      for (const rows of all) {
        const row = rows.find((r) => r.subject.name.trim().toLowerCase() === key);
        const result = row && assessScore(row.grade, row.subject, defaults);
        if (result?.status !== "graded") continue;
        sum += result.total;
        sumMax += result.max;
        count += 1;
      }
      return {
        subjectId: su.id,
        avg: count > 0 ? sum / count : null,
        max: count > 0 ? sumMax / count : 0,
        avgPct: sumMax > 0 ? (sum / sumMax) * 100 : null,
      };
    });

    let classTotal = 0, classMax = 0, counted = 0, waiting = 0;
    for (const rows of all) {
      const result = summarizeScores(rows, defaults, { includeActivities: includeActivityInSum });
      classTotal += result.total;
      classMax += result.max;
      if (result.max > 0) counted += 1;
      if (result.pending > 0) waiting += 1;
    }

    return {
      subjectAverages,
      avgTotalScore: counted > 0 ? classTotal / counted : 0,
      avgTotalMax: counted > 0 ? classMax / counted : 0,
      avgClassPct: classMax > 0 ? (classTotal / classMax) * 100 : null,
      waiting,
    };
  }, [students, subjects, rowsOf, includeActivityInSum, defaults]);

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
          <span>รอคะแนน = ยังกรอกไม่ครบ ไม่นับในคะแนนรวม</span>
        </div>
        <span className="tabular-nums">
          ทั้งหมด {students.length} คน · {subjects.length} วิชา
          {summary.waiting > 0 && ` · คะแนนยังไม่ครบ ${summary.waiting} คน`}
        </span>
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
                      <div className="text-xs font-medium text-[var(--ink-muted)]">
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
                const scores = scoresOf(s.student_id);
                const { total, max: totalMax, percentage, pending } = scores.summary;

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
                      <div className="text-xs text-[var(--ink-muted)] font-mono">
                        {s.student_id}
                      </div>
                    </td>
                    {subjects.map((su) => {
                      const result = scores.cell(su);
                      if (result?.status !== "graded") {
                        return (
                          <td
                            key={su.id}
                            className="px-3 py-2 num text-xs text-[var(--ink-muted)] whitespace-nowrap"
                          >
                            {result?.status === "pending" ? "รอคะแนน" : "—"}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={su.id}
                          className={`px-3 py-2 num text-xs font-semibold ${toneOf(result.percent)}`}
                        >
                          {result.total}/{result.max}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 num text-xs font-bold text-[var(--ink)]">
                      {total}/{totalMax}
                    </td>
                    <td className="px-3 py-2 num">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${percentage === null ? "border-transparent text-[var(--ink-muted)]" : gradeInfo(percentage).badge}`}
                      >
                        {formatPercent(percentage)}
                      </span>
                      {pending > 0 && (
                        <div className="text-xs text-[var(--ink-muted)] whitespace-nowrap">รอ {pending} วิชา</div>
                      )}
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
                    {sa.avg !== null ? `${sa.avg.toFixed(1)}/${Math.round(sa.max)}` : "—"}
                  </td>
                ))}
                <td className="px-3 py-2 num font-bold">
                  {summary.avgTotalScore.toFixed(1)}/{summary.avgTotalMax.toFixed(0)}
                </td>
                <td className="px-3 py-2 num font-bold text-[var(--accent)]">
                  {formatPercent(summary.avgClassPct)}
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
          const scores = scoresOf(student.student_id);
          const { total, max: totalMax, percentage, pending } = scores.summary;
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
                    {total}/{totalMax}
                  </div>
                </div>
                <div>
                  <div className="lbl">เฉลี่ย</div>
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${percentage === null ? "border-transparent text-[var(--ink-muted)]" : gradeInfo(percentage).badge}`}
                  >
                    {formatPercent(percentage)}
                  </span>
                  {pending > 0 && <div className="text-xs text-[var(--ink-muted)]">รอ {pending} วิชา</div>}
                </div>
              </div>
              <div className="space-y-2">
                {subjects.map((subject) => {
                  const result = scores.cell(subject);
                  const graded = result?.status === "graded";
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
                          !graded
                            ? "text-[var(--ink-muted)]"
                            : result.percent >= 80
                            ? "text-[var(--status-ok)]"
                            : result.percent < 60
                            ? "text-[var(--status-danger)]"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {graded ? `${result.total}/${result.max}` : result?.status === "pending" ? "รอคะแนน" : "—"}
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
