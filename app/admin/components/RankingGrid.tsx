"use client";

import { type RankingRow } from "./types";
import { formatPercent, rankOrder } from "../../lib/studentScore";
import PaginationBar, { usePagination } from "./PaginationBar";

export default function RankingGrid({
  classroomSorted,
  schoolSorted,
  classroomCount,
  schoolCount,
  subtitleSuffix,
}: {
  classroomSorted: RankingRow[];
  schoolSorted: RankingRow[];
  classroomCount: number;
  schoolCount: number;
  subtitleSuffix?: string;
}) {
  const classroomPagination = usePagination(classroomSorted, 5);
  const schoolPagination = usePagination(schoolSorted, 5);
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Classroom Ranking */}
      <div className="card-modern overflow-hidden border-purple-100/60 dark:border-purple-500/25">
        <div className="px-5 py-4 bg-gradient-to-r from-purple-50 dark:from-purple-500/10 to-indigo-50 dark:to-indigo-500/10 border-b border-purple-100 dark:border-purple-500/25">
          <h3 className="font-bold text-purple-800 dark:text-purple-300 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16M4 21h16" />
            </svg>
            อันดับในห้องเรียน
          </h3>
          <p className="text-xs text-purple-500 dark:text-purple-400 mt-0.5">
            {classroomCount} คน{subtitleSuffix}
          </p>
        </div>
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="led w-full text-sm">
            <thead className="bg-muted text-muted-foreground text-xs">
              <tr>
                <th className="px-3 py-2.5 text-center font-bold w-14">อันดับ</th>
                <th className="px-3 py-2.5 font-bold">ชื่อ-นามสกุล</th>
                <th className="px-3 py-2.5 text-center font-bold w-16">ห้อง</th>
                <th className="px-3 py-2.5 text-center font-bold w-20">เปอร์เซ็นต์</th>
                <th className="px-3 py-2.5 text-center font-bold w-16">GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {classroomPagination.paginatedItems.map((s) => (
                <tr
                  key={`cr-${s.student_id}`}
                  className={`transition-colors ${
                    rankOrder(s.classroom_rank) <= 3 ? "bg-amber-50/40 dark:bg-amber-500/10" : "hover:bg-muted"
                  }`}
                >
                  <td className="px-3 py-2.5 text-center">
                    {rankOrder(s.classroom_rank) <= 3 ? (
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                          s.classroom_rank === 1
                            ? "bg-amber-400 text-white"
                            : s.classroom_rank === 2
                            ? "bg-gray-300 text-white"
                            : "bg-orange-300 text-white"
                        }`}
                      >
                        {s.classroom_rank ?? "—"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-bold text-xs">{s.classroom_rank ?? "—"}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground text-xs">{s.student_name}</div>
                    <div className="text-xs text-subtle-foreground">{s.student_id}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}</div>
                  </td>
                  <td className="px-3 py-2.5 text-center text-xs text-muted-foreground font-semibold">
                    {s.classroom_name}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`text-xs font-bold ${
                        s.percentage >= 80
                          ? "text-status-ok"
                          : s.percentage >= 60
                          ? "text-status-warn"
                          : s.percentage >= 50
                          ? "text-orange-600 dark:text-orange-400"
                          : "text-status-danger"
                      }`}
                    >
                      {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-lg text-xs font-bold ${
                        s.subject_count === 0
                          ? "text-[var(--ink-muted)]"
                          : s.gpa >= 3.0
                          ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : s.gpa >= 2.0
                          ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : s.gpa >= 1.0
                          ? "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300"
                          : "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {s.subject_count === 0 ? "—" : s.gpa.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mobile Cards */}
        <div className="md:hidden p-3 space-y-2.5">
          {classroomPagination.paginatedItems.map((s) => (
            <div
              key={`cr-mob-${s.student_id}`}
              className={`p-3 rounded-xl border border-border flex items-center justify-between gap-3 ${
                rankOrder(s.classroom_rank) <= 3 ? "bg-amber-50/40 dark:bg-amber-500/10 border-amber-200/50" : "bg-card"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">
                  {rankOrder(s.classroom_rank) <= 3 ? (
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                        s.classroom_rank === 1
                          ? "bg-amber-400 text-white"
                          : s.classroom_rank === 2
                          ? "bg-gray-300 text-white"
                          : "bg-orange-300 text-white"
                      }`}
                    >
                      {s.classroom_rank ?? "—"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-muted text-muted-foreground font-bold text-xs">
                      {s.classroom_rank ?? "—"}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground text-xs truncate">{s.student_name}</div>
                  <div className="text-xs text-subtle-foreground">
                    รหัส {s.student_id} • ห้อง {s.classroom_name}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-right">
                <div>
                  <div
                    className={`text-xs font-bold ${
                      s.percentage >= 80
                        ? "text-status-ok"
                        : s.percentage >= 60
                        ? "text-status-warn"
                        : s.percentage >= 50
                        ? "text-orange-600 dark:text-orange-400"
                        : "text-status-danger"
                    }`}
                  >
                    {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                  </div>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-xs font-bold ${
                      s.subject_count === 0
                        ? "text-[var(--ink-muted)]"
                        : s.gpa >= 3.0
                        ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : s.gpa >= 2.0
                        ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : s.gpa >= 1.0
                        ? "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300"
                        : "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    GPA {s.subject_count === 0 ? "—" : s.gpa.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-4 pb-3">
          <PaginationBar
            totalItems={classroomPagination.totalItems}
            currentPage={classroomPagination.currentPage}
            totalPages={classroomPagination.totalPages}
            perPage={classroomPagination.perPage}
            onPageChange={classroomPagination.setCurrentPage}
            onPerPageChange={classroomPagination.setPerPage}
            unitLabel="คน"
          />
        </div>
      </div>

      {/* School Ranking */}
      <div className="card-modern overflow-hidden border-blue-100/60 dark:border-blue-500/25">
        <div className="px-5 py-4 bg-gradient-to-r from-blue-50 dark:from-blue-500/10 to-indigo-50 dark:to-indigo-500/10 border-b border-blue-100 dark:border-blue-500/25">
          <h3 className="font-bold text-blue-800 dark:text-blue-300 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
            </svg>
            อันดับทั้งโรงเรียน
          </h3>
          <p className="text-xs text-blue-500 dark:text-blue-400 mt-0.5">
            {schoolCount} คน{subtitleSuffix}
          </p>
        </div>
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="led w-full text-sm">
            <thead className="bg-muted text-muted-foreground text-xs">
              <tr>
                <th className="px-3 py-2.5 text-center font-bold w-14">อันดับ</th>
                <th className="px-3 py-2.5 font-bold">ชื่อ-นามสกุล</th>
                <th className="px-3 py-2.5 text-center font-bold w-16">ห้อง</th>
                <th className="px-3 py-2.5 text-center font-bold w-20">เปอร์เซ็นต์</th>
                <th className="px-3 py-2.5 text-center font-bold w-16">GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {schoolPagination.paginatedItems.map((s) => (
                <tr
                  key={`sr-${s.student_id}`}
                  className={`transition-colors ${
                    rankOrder(s.school_rank) <= 3 ? "bg-amber-50/40 dark:bg-amber-500/10" : "hover:bg-muted"
                  }`}
                >
                  <td className="px-3 py-2.5 text-center">
                    {rankOrder(s.school_rank) <= 3 ? (
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                          s.school_rank === 1
                            ? "bg-amber-400 text-white"
                            : s.school_rank === 2
                            ? "bg-gray-300 text-white"
                            : "bg-orange-300 text-white"
                        }`}
                      >
                        {s.school_rank ?? "—"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-bold text-xs">{s.school_rank ?? "—"}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground text-xs">{s.student_name}</div>
                    <div className="text-xs text-subtle-foreground">{s.student_id}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}</div>
                  </td>
                  <td className="px-3 py-2.5 text-center text-xs text-muted-foreground font-semibold">
                    {s.classroom_name}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`text-xs font-bold ${
                        s.percentage >= 80
                          ? "text-status-ok"
                          : s.percentage >= 60
                          ? "text-status-warn"
                          : s.percentage >= 50
                          ? "text-orange-600 dark:text-orange-400"
                          : "text-status-danger"
                      }`}
                    >
                      {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-lg text-xs font-bold ${
                        s.subject_count === 0
                          ? "text-[var(--ink-muted)]"
                          : s.gpa >= 3.0
                          ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : s.gpa >= 2.0
                          ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : s.gpa >= 1.0
                          ? "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300"
                          : "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {s.subject_count === 0 ? "—" : s.gpa.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mobile Cards */}
        <div className="md:hidden p-3 space-y-2.5">
          {schoolPagination.paginatedItems.map((s) => (
            <div
              key={`sr-mob-${s.student_id}`}
              className={`p-3 rounded-xl border border-border flex items-center justify-between gap-3 ${
                rankOrder(s.school_rank) <= 3 ? "bg-amber-50/40 dark:bg-amber-500/10 border-amber-200/50" : "bg-card"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">
                  {rankOrder(s.school_rank) <= 3 ? (
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                        s.school_rank === 1
                          ? "bg-amber-400 text-white"
                          : s.school_rank === 2
                          ? "bg-gray-300 text-white"
                          : "bg-orange-300 text-white"
                      }`}
                    >
                      {s.school_rank ?? "—"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-muted text-muted-foreground font-bold text-xs">
                      {s.school_rank ?? "—"}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground text-xs truncate">{s.student_name}</div>
                  <div className="text-xs text-subtle-foreground">
                    รหัส {s.student_id} • ห้อง {s.classroom_name}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-right">
                <div>
                  <div
                    className={`text-xs font-bold ${
                      s.percentage >= 80
                        ? "text-status-ok"
                        : s.percentage >= 60
                        ? "text-status-warn"
                        : s.percentage >= 50
                        ? "text-orange-600 dark:text-orange-400"
                        : "text-status-danger"
                    }`}
                  >
                    {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                  </div>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-xs font-bold ${
                      s.subject_count === 0
                        ? "text-[var(--ink-muted)]"
                        : s.gpa >= 3.0
                        ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : s.gpa >= 2.0
                        ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : s.gpa >= 1.0
                        ? "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300"
                        : "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    GPA {s.subject_count === 0 ? "—" : s.gpa.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-4 pb-3">
          <PaginationBar
            totalItems={schoolPagination.totalItems}
            currentPage={schoolPagination.currentPage}
            totalPages={schoolPagination.totalPages}
            perPage={schoolPagination.perPage}
            onPageChange={schoolPagination.setCurrentPage}
            onPerPageChange={schoolPagination.setPerPage}
            unitLabel="คน"
          />
        </div>
      </div>
    </div>
  );
}
