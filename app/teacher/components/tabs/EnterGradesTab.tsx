import { formatPercent } from "../../../lib/studentScore";
import { AlertTriangle, Pencil } from "lucide-react";
import type { KeyboardEvent } from "react";
import RowMenu from "../RowMenu";
import { formatThaiDateRange } from "../../../lib/format";
import {
  findGrade,
  type DBStudent,
  type DBGrade,
  type DBClassroom,
  type DBSubject,
  type RowScore,
  type CombinedActivityResult,
  getResultLabel,
  getScoreState,
  SCORE_STATE_LABEL,
} from "../types";

interface EnterGradesTabProps {
  isGradingActive: boolean;
  settingsStartDate: string;
  settingsEndDate: string;

  enterSubject: string;
  enterClassroom: string;
  enterTerm: string;

  grades: DBGrade[];
  classrooms: DBClassroom[];

  currentSubjectObj: DBSubject | undefined;
  currentSubjectType: "main" | "activity";
  currentDisplayMode: "separate" | "combined";
  currentMidtermMax: number;
  currentFinalMax: number;
  isCombined: boolean;
  onChangeDisplayMode: (mode: "separate" | "combined") => void;

  currentClassroomStudents: DBStudent[];
  savedCount: number;
  /** Saves every edited row. */
  onSave: () => void;
  /** Edited, not yet saved rows by student id. */
  drafts: Record<string, RowScore>;
  onPrintStudentList: () => void;
  onExportStudentListExcel: () => void;

  useCombinedActivity: boolean;
  scoredActivitySubjects: DBSubject[];
  getCombinedActivityResult: (studentId: string, term: string) => CombinedActivityResult | null;

  rowScores: Record<string, RowScore>;
  setRowScores: (updater: (prev: Record<string, RowScore>) => Record<string, RowScore>) => void;
  saving: boolean;
  /** Why an edited row cannot be saved, by student id. */
  rowErrors: Record<string, string>;
  onDeleteGrade: (id: string) => void;
}

export default function EnterGradesTab({
  isGradingActive,
  settingsStartDate,
  settingsEndDate,
  enterSubject,
  enterClassroom,
  enterTerm,
  grades,
  classrooms,
  currentSubjectObj,
  currentSubjectType,
  currentDisplayMode,
  currentMidtermMax,
  currentFinalMax,
  isCombined,
  onChangeDisplayMode,
  currentClassroomStudents,
  savedCount,
  onSave,
  drafts,
  onPrintStudentList,
  onExportStudentListExcel,
  useCombinedActivity,
  scoredActivitySubjects,
  getCombinedActivityResult,
  rowScores,
  setRowScores,
  saving,
  rowErrors,
  onDeleteGrade,
}: EnterGradesTabProps) {
  const isInvalid = (studentId: string, value: string, max: number) => {
    if (!rowErrors[studentId]) return false;
    // A combined total has one box; otherwise mark the box that is out of range.
    if (isCombined) return true;
    return value !== "" && (Number(value) < 0 || Number(value) > max);
  };
  const invalidProps = (studentId: string, value: string, max: number) =>
    isInvalid(studentId, value, max)
      ? { "aria-invalid": true as const }
      : {};
  // What the typed values still lack; a grade is only shown once nothing is missing.
  const rowState = (row: RowScore) =>
    getScoreState(
      {
        midterm_score: row.midterm === "" ? null : Number(row.midterm),
        final_score: isCombined || row.final === "" ? null : Number(row.final),
      },
      currentSubjectObj,
    );
  const resultFor = (row: RowScore, total: number | null, studentId: string) => {
    if (total === null || rowErrors[studentId]) return null;
    const state = rowState(row);
    return state === "complete"
      ? getResultLabel(total, currentMidtermMax + currentFinalMax, currentSubjectType)
      : { label: SCORE_STATE_LABEL[state], color: "bg-muted text-muted-foreground border-border" };
  };
  const rowError = (studentId: string) =>
    rowErrors[studentId] ? (
      <div role="alert" className="flex items-start gap-1 mt-1 text-xs font-semibold text-destructive">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
        <span>{rowErrors[studentId]}</span>
      </div>
    ) : null;

  const unsavedCount = currentClassroomStudents.filter(s => drafts[s.student_id]).length;
  const invalidCount = currentClassroomStudents.filter(s => rowErrors[s.student_id]).length;

  // Enter moves down the same column, Shift+Enter up; after the last student it
  // lands on the save button.
  const handleScoreKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const list = e.currentTarget.closest("[data-score-list]");
    const inputs = Array.from(list?.querySelectorAll<HTMLInputElement>(`input[data-score="${e.currentTarget.dataset.score}"]`) ?? []);
    const next = inputs[inputs.indexOf(e.currentTarget) + (e.shiftKey ? -1 : 1)];
    if (next) {
      next.focus();
      next.select();
    } else if (!e.shiftKey) {
      document.getElementById("save-scores")?.focus();
    }
  };

  const editedNote = (studentId: string) =>
    drafts[studentId] ? (
      <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-foreground">
        <Pencil className="w-3.5 h-3.5 shrink-0 text-status-warn" />
        แก้ไขแล้ว ยังไม่บันทึก
      </div>
    ) : null;

  return (
    <div className="space-y-5">

      {/* Grading Status Banner */}
      {!isGradingActive && (
        <div className="flex items-start gap-3 bg-status-danger-soft border border-status-danger/30 text-status-danger px-5 py-4 rounded-xl text-sm font-semibold">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-status-danger" />
          <span>ระบบปิดรับคะแนนชั่วคราว — นอกช่วงเวลา {formatThaiDateRange(settingsStartDate, settingsEndDate)}</span>
        </div>
      )}

      {enterSubject && currentSubjectType === "activity" && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground">รูปแบบกรอกคะแนน:</span>
          {(["separate", "combined"] as const).map(mode => (
            <button
              key={mode}
              type="button"
              aria-pressed={currentDisplayMode === mode}
              onClick={() => onChangeDisplayMode(mode)}
              className={`min-h-11 md:min-h-9 px-3 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                currentDisplayMode === mode
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              {mode === "separate" ? "แยกคะแนนเก็บ/สอบ" : "คะแนนรวมช่องเดียว"}
            </button>
          ))}
        </div>
      )}

      {/* Step 3: Score Table */}
      {enterSubject && enterClassroom && (
        <div className="ui-card overflow-hidden motion-panel-in">
          <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div>
                <div className="font-semibold text-foreground text-sm">
                  กรอกคะแนน · ห้อง {classrooms.find(c => c.id === enterClassroom)?.name}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap mt-0.5">
                  <span className="font-semibold">กรอกครบ {savedCount}/{currentClassroomStudents.length} คน</span>
                  <span className="text-subtle-foreground">·</span>
                  {(() => {
                    const currentGrades = currentClassroomStudents.map((student) => findGrade(grades, student.student_id, enterSubject, enterTerm));
                    const midtermCount = currentGrades.filter((grade) => grade?.midterm_score != null).length;
                    const finalCount = currentGrades.filter((grade) => grade?.final_score != null).length;
                    return isCombined
                      ? <span className="text-status-ok font-semibold">คะแนนรวม {midtermCount}/{currentClassroomStudents.length}</span>
                      : <span className="text-status-ok font-semibold">เก็บ {midtermCount}/{currentClassroomStudents.length} | สอบ {finalCount}/{currentClassroomStudents.length}</span>;
                  })()}
                  {currentSubjectType !== "activity" && (
                    <>
                      <span className="text-subtle-foreground">·</span>
                      <span className="text-primary font-semibold">{Number(currentSubjectObj?.credit_hours) || 1} หน่วยกิต</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={onPrintStudentList}
                disabled={currentClassroomStudents.length === 0}
                title="พิมพ์รายชื่อนักเรียน"
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a1 1 0 001-1v-4a1 1 0 00-1-1H9a1 1 0 00-1 1v4a1 1 0 001 1zm8-14V3a1 1 0 00-1-1H8a1 1 0 00-1 1v4h10z" />
                </svg>
                พิมพ์รายชื่อ
              </button>
              <button
                onClick={onExportStudentListExcel}
                disabled={currentClassroomStudents.length === 0}
                title="ส่งออกรายชื่อนักเรียนเป็น Excel"
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-6 4h6m2 5H7a2 2 0 01-2-2V4a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V20a2 2 0 01-2 2z" />
                </svg>
                Excel
              </button>
            </div>
          </div>

          {useCombinedActivity && currentSubjectType === "activity" && (
            <div className="px-5 py-2.5 bg-status-warn-soft border-b border-status-warn/30 text-xs text-status-warn font-medium">
              คอลัมน์ <span className="font-semibold">ผล</span> คำนวณจากคะแนนรวมทุกวิชากิจกรรมที่มีคะแนน:{" "}
              <span className="font-semibold">{scoredActivitySubjects.map(s => s.name).join(", ")}</span>
            </div>
          )}

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="tabular-nums w-full text-sm">
              <thead>
                <tr className="bg-muted border-b border-primary/30 text-foreground text-xs">
                  <th className="px-4 py-3.5 text-right font-semibold w-10">#</th>
                  <th className="text-left px-4 py-3.5 font-semibold w-28">รหัส</th>
                  <th className="text-left px-4 py-3.5 font-semibold">ชื่อ-สกุล</th>
                  {isCombined ? (
                    <th className="px-4 py-3.5 text-right font-semibold w-32">
                      คะแนนรวม
                      <div className="text-xs text-muted-foreground font-normal">(/{currentMidtermMax + currentFinalMax})</div>
                    </th>
                  ) : (
                    <>
                      <th className="px-4 py-3.5 text-right font-semibold w-28">
                        เก็บ
                        <div className="text-xs text-muted-foreground font-normal">(/{currentMidtermMax})</div>
                      </th>
                      <th className="px-4 py-3.5 text-right font-semibold w-28">
                        สอบ
                        <div className="text-xs text-muted-foreground font-normal">(/{currentFinalMax})</div>
                      </th>
                    </>
                  )}
                  <th className="px-4 py-3.5 text-right font-semibold w-16">รวม</th>
                  <th className="px-4 py-3.5 text-center font-semibold w-20">
                    {currentSubjectType === "activity"
                      ? (useCombinedActivity ? "ผล (รวม)" : "ผล")
                      : "เกรด"}
                  </th>
                  <th className="px-4 py-3.5 text-center font-semibold w-24"></th>
                </tr>
              </thead>
              <tbody data-score-list className="divide-y divide-border">
                {currentClassroomStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-muted-foreground text-sm">
                      ไม่มีนักเรียนในชั้นเรียนนี้
                    </td>
                  </tr>
                ) : (
                  currentClassroomStudents.map((s, idx) => {
                    const row = rowScores[s.student_id] || { midterm: "", final: "" };
                    const midNum = Number(row.midterm) || 0;
                    const finalNum = Number(row.final) || 0;
                    const total = isCombined
                      ? (row.midterm !== "" ? midNum : null)
                      : (row.midterm !== "" || row.final !== "" ? midNum + finalNum : null);
                    const resultInfo = resultFor(row, total, s.student_id);
                    const existingGrade = findGrade(grades, s.student_id, enterSubject, enterTerm);
                    const hasMidterm = existingGrade?.midterm_score != null;
                    const hasFinal = existingGrade?.final_score != null;
                    const isSaved = isCombined ? hasMidterm : hasMidterm || hasFinal;

                    return (
                      <tr
                        key={s.id}
                        className={`hover:bg-muted/80 transition-colors ${drafts[s.student_id] ? "bg-status-warn-soft" : isSaved ? "bg-status-ok-soft" : ""}`}
                      >
                        <td className="px-4 py-3 text-right text-muted-foreground font-medium text-sm">{idx + 1}</td>
                        <td className="px-4 py-3 font-semibold text-primary text-sm">{s.student_id}</td>
                        <td className="px-4 py-3 text-foreground font-medium">
                          <div className="flex items-center gap-2">
                            {s.name}
                            {isSaved && <span className="text-xs text-status-ok font-semibold">{isCombined ? "คะแนนรวมแล้ว" : `${hasMidterm ? "เก็บแล้ว" : "เก็บยังไม่กรอก"} | ${hasFinal ? "สอบแล้ว" : "สอบยังไม่กรอก"}`}</span>}
                          </div>
                          {editedNote(s.student_id)}
                          {rowError(s.student_id)}
                        </td>
                        {isCombined ? (
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="number" min="0" max={currentMidtermMax + currentFinalMax}
                              onWheel={e => e.currentTarget.blur()}
                              aria-label={`คะแนนรวม ${s.name} เต็ม ${currentMidtermMax + currentFinalMax}`}
                              data-score="midterm"
                              onKeyDown={handleScoreKeyDown}
                              inputMode="decimal"
                              enterKeyHint="next"
                              {...invalidProps(s.student_id, row.midterm, currentMidtermMax + currentFinalMax)}
                              disabled={!isGradingActive}
                              value={row.midterm}
                              onChange={e => setRowScores(prev => ({
                                ...prev,
                                [s.student_id]: { ...prev[s.student_id], midterm: e.target.value, final: "0" },
                              }))}
                              placeholder={`0-${currentMidtermMax + currentFinalMax}`}
                              className={`input-modern scroll-mb-28 w-full text-right ${isInvalid(s.student_id, row.midterm, currentMidtermMax + currentFinalMax) ? "!border-destructive" : ""} px-2 py-2 text-sm font-semibold disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed`}
                            />
                          </td>
                        ) : (
                          <>
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="number" min="0" max={currentMidtermMax}
                                onWheel={e => e.currentTarget.blur()}
                                aria-label={`คะแนนเก็บ ${s.name} เต็ม ${currentMidtermMax}`}
                                data-score="midterm"
                                onKeyDown={handleScoreKeyDown}
                                inputMode="decimal"
                                enterKeyHint="next"
                                {...invalidProps(s.student_id, row.midterm, currentMidtermMax)}
                                disabled={!isGradingActive}
                                value={row.midterm}
                                onChange={e => setRowScores(prev => ({
                                  ...prev,
                                  [s.student_id]: { ...prev[s.student_id], midterm: e.target.value },
                                }))}
                                placeholder={`/${currentMidtermMax}`}
                                className={`input-modern scroll-mb-28 w-full text-right ${isInvalid(s.student_id, row.midterm, currentMidtermMax) ? "!border-destructive" : ""} px-2 py-2 text-sm font-semibold disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed`}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="number" min="0" max={currentFinalMax}
                                onWheel={e => e.currentTarget.blur()}
                                aria-label={`คะแนนสอบ ${s.name} เต็ม ${currentFinalMax}`}
                                data-score="final"
                                onKeyDown={handleScoreKeyDown}
                                inputMode="decimal"
                                enterKeyHint="next"
                                {...invalidProps(s.student_id, row.final, currentFinalMax)}
                                disabled={!isGradingActive}
                                value={row.final}
                                onChange={e => setRowScores(prev => ({
                                  ...prev,
                                  [s.student_id]: { ...prev[s.student_id], final: e.target.value },
                                }))}
                                placeholder={`/${currentFinalMax}`}
                                className={`input-modern scroll-mb-28 w-full text-right ${isInvalid(s.student_id, row.final, currentFinalMax) ? "!border-destructive" : ""} px-2 py-2 text-sm font-semibold disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed`}
                              />
                            </td>
                          </>
                        )}
                        <td className="px-4 py-3 text-right font-semibold text-foreground">
                          {total !== null ? total : <span className="text-subtle-foreground">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {currentSubjectType === "activity" && useCombinedActivity ? (
                            (() => {
                              const combined = getCombinedActivityResult(s.student_id, enterTerm);
                              return combined ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold border ${combined.color}`}>
                                    {combined.label}
                                  </span>
                                  {!combined.pending && <span className="text-xs text-muted-foreground">{formatPercent(combined.percent)}</span>}
                                </div>
                              ) : <span className="text-subtle-foreground">—</span>;
                            })()
                          ) : resultInfo ? (
                            <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold border ${resultInfo.color}`}>
                              {resultInfo.label}
                            </span>
                          ) : (
                            <span className="text-subtle-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {existingGrade && (
                            <RowMenu
                              label={`ตัวเลือกของ ${s.name}`}
                              disabled={!isGradingActive || saving}
                              onDelete={() => onDeleteGrade(existingGrade.id)}
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div data-score-list className="md:hidden divide-y divide-border">
            {currentClassroomStudents.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">ไม่มีนักเรียนในชั้นเรียนนี้</div>
            ) : (
              currentClassroomStudents.map((s) => {
                const row = rowScores[s.student_id] || { midterm: "", final: "" };
                const midNum = Number(row.midterm) || 0;
                const finalNum = Number(row.final) || 0;
                const total = isCombined
                  ? (row.midterm !== "" ? midNum : null)
                  : (row.midterm !== "" || row.final !== "" ? midNum + finalNum : null);
                const resultInfo = resultFor(row, total, s.student_id);
                const existingGrade = findGrade(grades, s.student_id, enterSubject, enterTerm);
                const isSaved = !!existingGrade;
                return (
                  <div key={s.id} className={`p-4 ${drafts[s.student_id] ? "bg-status-warn-soft" : isSaved ? "bg-status-ok-soft" : "bg-card"}`}>
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="font-semibold text-foreground">{s.name}</div>
                        <div className="text-xs text-primary font-semibold mt-0.5">{s.student_id}</div>
                        {editedNote(s.student_id)}
                      </div>
                      <div className="flex items-center gap-2">
                        {currentSubjectType === "activity" && useCombinedActivity ? (
                          (() => {
                            const combined = getCombinedActivityResult(s.student_id, enterTerm);
                            return combined ? (
                              <span className={`px-2.5 py-1 rounded-lg text-sm font-semibold border ${combined.color}`}>
                                {combined.label}
                              </span>
                            ) : null;
                          })()
                        ) : resultInfo ? (
                          <span className={`px-2.5 py-1 rounded-lg text-sm font-semibold border ${resultInfo.color}`}>
                            {resultInfo.label}
                          </span>
                        ) : null}
                        {isSaved && (
                          <span className="w-6 h-6 bg-status-ok-soft rounded-full flex items-center justify-center">
                            <svg className="w-3.5 h-3.5 text-status-ok" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                        )}
                      </div>
                    </div>
                    {isCombined ? (
                      <div className="mb-3">
                        <label className="block text-xs text-muted-foreground mb-1.5 font-semibold">คะแนนรวม <span className="text-muted-foreground font-normal">(เต็ม {currentMidtermMax + currentFinalMax})</span></label>
                        <input
                          type="number" min="0" max={currentMidtermMax + currentFinalMax}
                          onWheel={e => e.currentTarget.blur()}
                          aria-label={`คะแนนรวม ${s.name} เต็ม ${currentMidtermMax + currentFinalMax}`}
                          data-score="midterm"
                          onKeyDown={handleScoreKeyDown}
                          inputMode="decimal"
                          enterKeyHint="next"
                          {...invalidProps(s.student_id, row.midterm, currentMidtermMax + currentFinalMax)}
                          disabled={!isGradingActive}
                          value={row.midterm}
                          onChange={e => setRowScores(prev => ({
                            ...prev,
                            [s.student_id]: { ...prev[s.student_id], midterm: e.target.value, final: "0" },
                          }))}
                          className={`input-modern scroll-mb-28 w-full text-center ${isInvalid(s.student_id, row.midterm, currentMidtermMax + currentFinalMax) ? "!border-destructive" : ""} px-3 py-2.5 text-base font-semibold disabled:bg-muted disabled:cursor-not-allowed`}
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <div>
                          <label className="block text-xs text-muted-foreground mb-1.5 font-semibold">เก็บ <span className="text-muted-foreground font-normal">/{currentMidtermMax}</span></label>
                          <input
                            type="number" min="0" max={currentMidtermMax}
                            onWheel={e => e.currentTarget.blur()}
                            aria-label={`คะแนนเก็บ ${s.name} เต็ม ${currentMidtermMax}`}
                            data-score="midterm"
                            onKeyDown={handleScoreKeyDown}
                            inputMode="decimal"
                            enterKeyHint="next"
                            {...invalidProps(s.student_id, row.midterm, currentMidtermMax)}
                            disabled={!isGradingActive}
                            value={row.midterm}
                            onChange={e => setRowScores(prev => ({
                              ...prev,
                              [s.student_id]: { ...prev[s.student_id], midterm: e.target.value },
                            }))}
                            className={`input-modern scroll-mb-28 w-full text-center ${isInvalid(s.student_id, row.midterm, currentMidtermMax) ? "!border-destructive" : ""} px-3 py-2.5 text-base font-semibold disabled:bg-muted disabled:cursor-not-allowed`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-muted-foreground mb-1.5 font-semibold">สอบ <span className="text-muted-foreground font-normal">/{currentFinalMax}</span></label>
                          <input
                            type="number" min="0" max={currentFinalMax}
                            onWheel={e => e.currentTarget.blur()}
                            aria-label={`คะแนนสอบ ${s.name} เต็ม ${currentFinalMax}`}
                            data-score="final"
                            onKeyDown={handleScoreKeyDown}
                            inputMode="decimal"
                            enterKeyHint="next"
                            {...invalidProps(s.student_id, row.final, currentFinalMax)}
                            disabled={!isGradingActive}
                            value={row.final}
                            onChange={e => setRowScores(prev => ({
                              ...prev,
                              [s.student_id]: { ...prev[s.student_id], final: e.target.value },
                            }))}
                            className={`input-modern scroll-mb-28 w-full text-center ${isInvalid(s.student_id, row.final, currentFinalMax) ? "!border-destructive" : ""} px-3 py-2.5 text-base font-semibold disabled:bg-muted disabled:cursor-not-allowed`}
                          />
                        </div>
                      </div>
                    )}
                    <div className="mb-3 empty:hidden">{rowError(s.student_id)}</div>
                    <div className="flex items-center justify-between pt-3 border-t border-border">
                      <div className="text-sm font-semibold text-foreground">
                        รวม: {total !== null ? <span className="text-primary">{total}</span> : <span className="text-subtle-foreground">—</span>}
                      </div>
                      {existingGrade && (
                        <RowMenu
                          label={`ตัวเลือกของ ${s.name}`}
                          disabled={!isGradingActive || saving}
                          onDelete={() => onDeleteGrade(existingGrade.id)}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* The page's one save action. Right padding keeps it clear of the chat button. */}
      {enterSubject && enterClassroom && isGradingActive && (
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-border bg-card py-3 px-4 md:pr-20">
          <div role="status" className="min-w-0 text-sm">
            <div className="font-semibold text-foreground tabular-nums">
              {unsavedCount > 0 ? `ยังไม่บันทึก ${unsavedCount} คน` : "ไม่มีรายการรอบันทึก"}
            </div>
            {invalidCount > 0 && (
              <div className="flex items-center gap-1 text-xs font-semibold text-destructive">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                คะแนนไม่ถูกต้อง {invalidCount} คน
              </div>
            )}
          </div>
          <button
            id="save-scores"
            type="button"
            onClick={onSave}
            disabled={saving || unsavedCount === 0}
            className="shrink-0 min-h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? "กำลังบันทึก..." : "บันทึก"}
          </button>
        </div>
      )}
    </div>
  );
}
