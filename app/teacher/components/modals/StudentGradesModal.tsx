import { useDialogA11y } from "@/app/components/useDialogA11y";
import ModalPortal from "@/app/components/ModalPortal";
import { type DBStudent, type DBGrade, type DBSubject, getResultLabel, getScoreState, isCombinedSubject, SCORE_STATE_LABEL } from "../types";

interface StudentGradesModalProps {
  student: DBStudent | null;
  grades: DBGrade[];
  subjectsList: DBSubject[];
  activeSettingId: number | null;
  currentTerm: string;
  midtermMax: number;
  finalMax: number;
  gpa: string | null;
  onClose: () => void;
}

// เรียงเทอมจากใหม่ไปเก่า (รูปแบบ "เทอม/ปีการศึกษา")
function compareTermDesc(a: string, b: string) {
  const [ta, ya] = a.split("/").map(Number);
  const [tb, yb] = b.split("/").map(Number);
  if ((yb || 0) !== (ya || 0)) return (yb || 0) - (ya || 0);
  return (tb || 0) - (ta || 0);
}

export default function StudentGradesModal({
  student,
  grades,
  subjectsList,
  activeSettingId,
  currentTerm,
  midtermMax,
  finalMax,
  gpa,
  onClose,
}: StudentGradesModalProps) {
  const dialogRef = useDialogA11y(true, onClose);

  if (!student) return null;

  const findSubject = (name: string) => {
    const key = name?.trim().toLowerCase();
    const matches = subjectsList.filter(s => s.name?.trim().toLowerCase() === key);
    return matches.find(s => s.setting_id === activeSettingId) ?? matches[0];
  };

  const studentGrades = grades.filter(g => g.student_id === student.student_id && g.term === currentTerm);
  // เปอร์เซ็นต์คะแนนรวม คิดเฉพาะวิชาหลัก (ขอบเขตเดียวกับ GPA)
  let scoreSum = 0;
  let maxSum = 0;
  studentGrades.forEach(g => {
    const subject = findSubject(g.subject);
    if (subject?.subject_type === "activity" || getScoreState(g, subject) !== "complete") return;
    scoreSum += (g.midterm_score ?? 0) + (g.final_score ?? 0);
    maxSum += (Number(subject?.midterm_max_score) || midtermMax) + (Number(subject?.final_max_score) || finalMax);
  });
  const percent = maxSum > 0 ? `${((scoreSum / maxSum) * 100).toFixed(2)}%` : "—";

  const terms = Array.from(new Set(studentGrades.map(g => g.term))).sort((a, b) => {
    if (a === currentTerm) return -1;
    if (b === currentTerm) return 1;
    return compareTermDesc(a, b);
  });

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-4 motion-backdrop-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-grades-title"
        className="bg-card rounded-xl shadow-lg w-full max-w-2xl max-h-[85vh] sm:max-h-[90vh] my-auto flex flex-col border border-border motion-sheet-in overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-border bg-card">
          <div className="min-w-0">
            <h3 id="student-grades-title" className="text-lg font-semibold text-foreground">คะแนนและเกรด</h3>
            <p className="text-sm font-semibold text-muted-foreground mt-0.5 truncate">{student.name} · {student.student_id}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-xs font-semibold text-muted-foreground">เปอร์เซ็นต์</div>
              <div className="text-xl font-semibold text-primary leading-none">{percent}</div>
            </div>
            <div className="w-px h-8 bg-border" aria-hidden="true" />
            <div className="text-right">
              <div className="text-xs font-semibold text-muted-foreground">GPA ภาคเรียน</div>
              <div className="text-xl font-semibold text-primary leading-none">{gpa ?? "—"}</div>
            </div>
            <button
              onClick={onClose}
              aria-label="ปิด"
              className="text-muted-foreground hover:text-foreground p-1.5 hover:bg-muted rounded-full transition-colors cursor-pointer border-0 bg-transparent"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
          {terms.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">ยังไม่มีคะแนนของนักเรียนคนนี้</div>
          ) : (
            terms.map(term => {
              const termGrades = studentGrades.filter(g => g.term === term);
              return (
                <div key={term}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="text-xs font-semibold text-muted-foreground">ภาคเรียน {term}</div>
                    {term === currentTerm && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-primary">ปัจจุบัน</span>
                    )}
                  </div>
                  <div className="rounded-xl border border-border/60 overflow-x-auto">
                    <table className="tabular-nums w-full text-sm min-w-[420px]">
                      <thead>
                        <tr className="bg-muted text-foreground text-xs">
                          <th className="px-3 sm:px-4 py-2.5 text-left font-semibold">วิชา</th>
                          <th className="px-2 py-2.5 text-right font-semibold w-16">เก็บ</th>
                          <th className="px-2 py-2.5 text-right font-semibold w-16">สอบ</th>
                          <th className="px-2 py-2.5 text-right font-semibold w-16">รวม</th>
                          <th className="px-3 py-2.5 text-center font-semibold w-20">เกรด</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {termGrades.map(g => {
                          const subject = findSubject(g.subject);
                          const mMax = Number(subject?.midterm_max_score) || midtermMax;
                          const fMax = Number(subject?.final_max_score) || finalMax;
                          const subjectType = subject?.subject_type ?? "main";
                          const state = getScoreState(g, subject);
                          const hasScore = state !== "empty";
                          const total = (g.midterm_score ?? 0) + (g.final_score ?? 0);
                          const result = getResultLabel(total, mMax + fMax, subjectType);
                          return (
                            <tr key={g.id}>
                              <td className="px-3 sm:px-4 py-2.5 font-medium text-foreground">
                                {g.subject}
                                {subjectType === "activity" && (
                                  <span className="ml-1.5 text-xs text-muted-foreground font-normal">(กิจกรรม)</span>
                                )}
                              </td>
                              {isCombinedSubject(subject) ? (
                                <td colSpan={2} className="px-2 py-2.5 text-center text-sm text-muted-foreground">คะแนนรวมช่องเดียว</td>
                              ) : (
                                <>
                                  <td className="px-2 py-2.5 text-right text-muted-foreground">
                                    {g.midterm_score ?? "-"}<span className="text-xs text-subtle-foreground">/{mMax}</span>
                                  </td>
                                  <td className="px-2 py-2.5 text-right text-muted-foreground">
                                    {g.final_score ?? "-"}<span className="text-xs text-subtle-foreground">/{fMax}</span>
                                  </td>
                                </>
                              )}
                              <td className="px-2 py-2.5 text-right font-semibold text-foreground">{hasScore ? total : "-"}</td>
                              <td className="px-3 py-2.5 text-center">
                                {state === "complete" ? (
                                  <span className={`inline-block px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${result.color}`}>
                                    {subjectType === "activity" ? result.label : `${result.label} (${result.point})`}
                                  </span>
                                ) : (
                                  <span className="text-xs font-semibold text-muted-foreground">{SCORE_STATE_LABEL[state]}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
