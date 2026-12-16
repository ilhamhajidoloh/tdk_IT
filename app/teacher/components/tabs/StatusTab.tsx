import { BookOpen } from "lucide-react";
import { findGrade, type DBStudent, type DBGrade, type DBClassroom, type DBSubject, getScoreState } from "../types";

interface StatusTabProps {
  mySubjects: DBSubject[];
  statusSubject: string;
  statusClassroom: string;
  classrooms: DBClassroom[];
  statusStudents: DBStudent[];
  statusTerm: string;
  grades: DBGrade[];
}

interface ScoreStatusBadgeProps {
  isCombined: boolean;
  hasMidterm: boolean;
  hasFinal: boolean;
  complete: boolean;
}

function ScoreStatusBadge({ isCombined, hasMidterm, hasFinal, complete }: ScoreStatusBadgeProps) {
  const hasAny = hasMidterm || hasFinal;
  const containerClass = complete
    ? "border-status-ok/30 bg-status-ok-soft"
    : hasAny
    ? "border-status-warn/30 bg-status-warn-soft"
    : "border-status-danger/30 bg-status-danger-soft";
  const statusClass = (done: boolean) =>
    done ? "text-status-ok" : "text-status-danger";

  return (
    <div className={`inline-flex w-[160px] max-w-full flex-col gap-1 rounded-xl border px-3 py-2 text-left ${containerClass}`}>
      {isCombined ? (
        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-muted-foreground">คะแนนรวม</span>
          <span className={statusClass(complete)}>{complete ? "กรอกแล้ว" : "ยังไม่กรอก"}</span>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="text-muted-foreground">คะแนนเก็บ</span>
            <span className={statusClass(hasMidterm)}>{hasMidterm ? "กรอกแล้ว" : "ยังไม่กรอก"}</span>
          </div>
          <div className="h-px bg-border/60" />
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="text-muted-foreground">คะแนนสอบ</span>
            <span className={statusClass(hasFinal)}>{hasFinal ? "กรอกแล้ว" : "ยังไม่กรอก"}</span>
          </div>
        </>
      )}
    </div>
  );
}

export default function StatusTab({
  mySubjects,
  statusSubject,
  statusClassroom,
  classrooms,
  statusStudents,
  statusTerm,
  grades,
}: StatusTabProps) {
  return (
    <div className="space-y-5 motion-panel-in">
      {/* Status Table */}
      {statusSubject && statusClassroom ? (
        (() => {
          const subject = mySubjects.find(
            (s) => s.name.trim().toLowerCase() === statusSubject.trim().toLowerCase()
          );
          const isCombined =
            subject?.subject_type === "activity" && subject.score_display_mode === "combined";
          const getGrade = (studentId: string) =>
            findGrade(grades, studentId, statusSubject, statusTerm);
          const getParts = (studentId: string) => {
            const grade = getGrade(studentId);
            return {
              complete: getScoreState(grade, subject) === "complete",
              hasMidterm: grade?.midterm_score != null,
              hasFinal: grade?.final_score != null,
            };
          };
          const midtermCount = statusStudents.filter((s) => getParts(s.student_id).hasMidterm).length;
          const finalCount = statusStudents.filter((s) => getParts(s.student_id).hasFinal).length;
          const completeCount = statusStudents.filter((s) => getParts(s.student_id).complete).length;
          const pct = statusStudents.length > 0 ? Math.round((completeCount / statusStudents.length) * 100) : 0;

          return (
            <div className="ui-card overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 text-muted-foreground">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-foreground text-sm sm:text-base">
                      วิชา: <span className="text-primary">{statusSubject}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      ห้อง {classrooms.find((c) => c.id === statusClassroom)?.name} · เทอม {statusTerm}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex items-stretch gap-3">
                  <div className="text-center px-2">
                    <div className="text-lg sm:text-xl font-semibold text-status-ok">
                      {isCombined ? `${completeCount}/${statusStudents.length}` : `${midtermCount}/${statusStudents.length}`}
                    </div>
                    <div className="text-xs text-muted-foreground font-semibold whitespace-nowrap">
                      {isCombined ? "คะแนนรวม" : "คะแนนเก็บ"}
                    </div>
                  </div>
                  <div className="hidden sm:block w-px h-8 self-center bg-border" />
                  <div className="text-center px-2">
                    <div
                      className={`text-lg sm:text-xl font-semibold ${
                        isCombined
                          ? "text-status-danger"
                          : "text-status-ok"
                      }`}
                    >
                      {isCombined
                        ? `${statusStudents.length - completeCount}/${statusStudents.length}`
                        : `${finalCount}/${statusStudents.length}`}
                    </div>
                    <div className="text-xs text-muted-foreground font-semibold whitespace-nowrap">
                      {isCombined ? "ยังไม่กรอก" : "คะแนนสอบ"}
                    </div>
                  </div>
                  {!isCombined && (
                    <>
                      <div className="hidden sm:block w-px h-8 self-center bg-border" />
                      <div className="text-center px-2 col-span-2 sm:col-span-1">
                        <div className="text-lg sm:text-xl font-semibold text-primary">
                          {completeCount}/{statusStudents.length}
                        </div>
                        <div className="text-xs text-muted-foreground font-semibold whitespace-nowrap">
                          กรอกครบ
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              {statusStudents.length > 0 && (
                <div className="px-5 py-3.5 border-b border-border bg-muted/30">
                  <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1.5">
                    <span>{isCombined ? "ความคืบหน้าคะแนนรวม" : "ความคืบหน้าคะแนนเก็บและสอบ"}</span>
                    <span className="text-primary font-semibold">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="tabular-nums w-full text-sm">
                  <thead>
                    <tr className="bg-muted/60 border-b border-border text-foreground text-xs">
                      <th className="px-5 py-3 text-right font-semibold w-14">#</th>
                      <th className="px-5 py-3 text-left font-semibold w-32">รหัส</th>
                      <th className="px-5 py-3 text-left font-semibold">ชื่อนักเรียน</th>
                      <th className="px-5 py-3 text-center font-semibold w-56">สถานะคะแนน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {statusStudents.map((s, idx) => {
                      const { hasMidterm, hasFinal, complete } = getParts(s.student_id);
                      const has = complete;
                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-muted/40 transition-colors ${
                            has ? "bg-status-ok-soft" : ""
                          }`}
                        >
                          <td className="px-5 py-3.5 text-right text-muted-foreground text-sm">{idx + 1}</td>
                          <td className="px-5 py-3.5 font-semibold text-primary text-sm font-mono">
                            {s.student_id}
                          </td>
                          <td className="px-5 py-3.5 font-medium text-foreground">{s.name}</td>
                          <td className="px-5 py-3 text-center align-middle">
                            <ScoreStatusBadge isCombined={isCombined} hasMidterm={hasMidterm} hasFinal={hasFinal} complete={complete} />
                          </td>
                        </tr>
                      );
                    })}
                    {statusStudents.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-muted-foreground">
                          ไม่มีนักเรียนในห้องนี้
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-border">
                {statusStudents.map((s) => {
                  const { hasMidterm, hasFinal, complete } = getParts(s.student_id);
                  const has = complete;
                  return (
                    <div
                      key={s.id}
                      className={`flex items-start justify-between gap-3 p-4 ${
                        has ? "bg-status-ok-soft" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="font-semibold text-sm text-foreground">{s.name}</div>
                        <div className="text-xs text-primary font-semibold font-mono mt-0.5">
                          {s.student_id}
                        </div>
                      </div>
                      <ScoreStatusBadge isCombined={isCombined} hasMidterm={hasMidterm} hasFinal={hasFinal} complete={complete} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()
      ) : null}
    </div>
  );
}
