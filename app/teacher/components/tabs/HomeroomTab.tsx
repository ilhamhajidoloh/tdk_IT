import { useState } from "react";
import { findGrade, type DBStudent, type DBClassroom, type DBGrade, type DBSubject, getScoreState, SCORE_STATE_LABEL } from "../types";
import RankingLists, { type RankingRow } from "../RankingLists";
import StudentGradesModal from "../modals/StudentGradesModal";
import LoadError from "../LoadError";

interface HomeroomTabProps {
  homeroomClass: DBClassroom | null;
  homeroomStudents: DBStudent[];
  grades: DBGrade[];
  /** Null until the student has at least one completely filled main subject. */
  calculateGPAForStudent: (studentId: string, termSettingId?: number) => string | null;
  subjectsList: DBSubject[];
  currentTerm: string;
  midtermMax: number;
  finalMax: number;

  otherTermSettings: { id: number; term: string; academic_year: string }[];
  rankingTermSettingId: number | null;
  setRankingTermSettingId: (id: number | null) => void;
  activeSettingId: number | null;

  rankingsLoaded: boolean;
  rankingsData: RankingRow[];
  onRetryRankings?: () => void;
  rankingsError: boolean;
  termDataError: boolean;
  termDataLoading: boolean;
  onRetryTermData: () => void;
}

export default function HomeroomTab({
  homeroomClass,
  homeroomStudents,
  grades,
  calculateGPAForStudent,
  subjectsList,
  currentTerm,
  midtermMax,
  finalMax,
  otherTermSettings,
  rankingTermSettingId,
  setRankingTermSettingId,
  activeSettingId,
  rankingsLoaded,
  rankingsData,
  onRetryRankings,
  rankingsError,
  termDataError,
  termDataLoading,
  onRetryTermData,
}: HomeroomTabProps) {
  const [selectedStudent, setSelectedStudent] = useState<DBStudent | null>(null);

  if (!homeroomClass) {
    return (
      <div className="space-y-5">
        <div className="ui-card p-12 text-center motion-panel-in">
          <div className="mx-auto mb-3 flex justify-center text-muted-foreground">
            <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">ยังไม่ได้รับมอบหมายห้องประจำชั้น</h3>
          <p className="text-sm text-muted-foreground">กรุณาติดต่อแอดมินเพื่อให้ผูกข้อมูลครูประจำชั้น</p>
        </div>
      </div>
    );
  }

  const myClassroomId = homeroomClass.id;
  const selectedTermSettingId = rankingTermSettingId || activeSettingId;
  const selectedTermInfo = otherTermSettings.find(s => s.id === selectedTermSettingId);
  const displayTerm = selectedTermInfo ? `${selectedTermInfo.term}/${selectedTermInfo.academic_year}` : currentTerm;

  const expectedSubjects = subjectsList.filter(s =>
    s.setting_id === selectedTermSettingId &&
    s.subject_type !== "activity" &&
    s.classroom_ids?.includes(myClassroomId) &&
    !s.score_disabled_classroom_ids?.includes(myClassroomId) &&
    (s.midterm_max_score == null || Number(s.midterm_max_score) + Number(s.final_max_score) > 0)
  );

  const studentSummary = (studentId: string) => {
    const states = expectedSubjects.map(subject => getScoreState(
      findGrade(grades, studentId, subject.name, displayTerm),
      subject,
    ));
    const gpa = calculateGPAForStudent(studentId, selectedTermSettingId ?? undefined);
    const gpaNum = gpa === null ? null : parseFloat(gpa);
    const waiting = states.includes("awaiting-final") ? "awaiting-final"
      : states.includes("awaiting-midterm") ? "awaiting-midterm"
      : "empty";
    let color = "bg-status-ok-soft text-status-ok border-status-ok/30";
    let label = "ดีเยี่ยม";
    if (gpaNum === null) { color = "bg-muted text-muted-foreground border-border"; label = SCORE_STATE_LABEL[waiting]; }
    else if (gpaNum < 1.0) { color = "bg-status-danger-soft text-status-danger border-status-danger/30"; label = "ต้องปรับปรุง"; }
    else if (gpaNum < 2.0) { color = "bg-status-warn-soft text-status-warn border-status-warn/30"; label = "พอใช้"; }
    else if (gpaNum < 3.0) { color = "bg-status-warn-soft text-status-warn border-status-warn/30"; label = "ดี"; }
    return { gpa, gpaNum, color, label, complete: states.filter(s => s === "complete").length, expected: states.length };
  };
  const summaries = new Map(homeroomStudents.map(s => [s.student_id, studentSummary(s.student_id)]));
  const countGpa = (test: (gpa: number) => boolean) =>
    Array.from(summaries.values()).filter(s => s.gpaNum !== null && test(s.gpaNum)).length;

  return (
    <div className="space-y-5">
      {/* Term Selector */}
      <div className="ui-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60">
          <h3 className="font-semibold text-foreground text-sm">เลือกภาคเรียนที่ต้องการดูข้อมูล</h3>
          <p className="text-sm text-muted-foreground mt-0.5">ปีการศึกษา {otherTermSettings.length > 0 ? otherTermSettings[0].academic_year : ""}</p>
        </div>
        <div className="p-5 flex flex-wrap gap-2">
          {otherTermSettings.map(s => (
            <button
              key={s.id}
              onClick={() => setRankingTermSettingId(s.id)}
              aria-pressed={rankingTermSettingId === s.id || (!rankingTermSettingId && s.id === activeSettingId)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors duration-200 cursor-pointer ${
                rankingTermSettingId === s.id || (!rankingTermSettingId && s.id === activeSettingId)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:border-primary hover:bg-muted"
              }`}
            >
              เทอม {s.term}
            </button>
          ))}
        </div>
      </div>

      {termDataLoading ? (
        <div role="status" className="ui-card p-8 text-center text-sm font-semibold text-muted-foreground">
          กำลังโหลดข้อมูลภาคเรียน...
        </div>
      ) : termDataError ? (
        <LoadError title="โหลดข้อมูลของภาคเรียนนี้ไม่สำเร็จ" onRetry={onRetryTermData} />
      ) : (
      <>
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 stagger-children">
        {[
          {
            label: "นักเรียนทั้งหมด",
            value: homeroomStudents.length,
            sub: `ชาย ${homeroomStudents.filter(s => s.gender === "male").length} · หญิง ${homeroomStudents.filter(s => s.gender === "female").length}`,
            tone: "text-primary",
            icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
          },
          { label: "GPA 3.00 ขึ้นไป", value: countGpa(gpa => gpa >= 3), tone: "text-status-ok", icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" },
          { label: "GPA ต่ำกว่า 2.00", value: countGpa(gpa => gpa < 2), tone: "text-status-warn", icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" },
          { label: "GPA ต่ำกว่า 1.00", value: countGpa(gpa => gpa < 1), tone: "text-status-danger", icon: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
        ].map((card, i) => (
          <div key={i} className="ui-card p-4 motion-panel-in">
            <svg aria-hidden="true" className={`w-5 h-5 mb-3 ${card.tone}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={card.icon} />
            </svg>
            <div className="text-2xl font-semibold text-foreground">{card.value}</div>
            <div className="text-xs text-muted-foreground font-medium mt-0.5">{card.label}</div>
            {"sub" in card && card.sub && (
              <div className="text-xs text-muted-foreground font-semibold mt-1">{card.sub}</div>
            )}
          </div>
        ))}
      </div>

      {/* Student Table */}
      <div className="ui-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60">
          <h3 className="font-semibold text-foreground">
            รายชื่อนักเรียน · ห้อง {homeroomClass.name}
            {homeroomClass.name_thai && homeroomClass.name_thai !== homeroomClass.name && (
              <span className="text-xs text-muted-foreground font-normal ml-2">({homeroomClass.name_thai})</span>
            )}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            GPA ภาคเรียนที่ {displayTerm} คิดเฉพาะวิชาหลักที่กรอกครบแล้ว · กดที่นักเรียนเพื่อดูคะแนนและเกรดรายวิชา
          </p>
        </div>

        {/* Desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="tabular-nums w-full text-sm">
            <thead>
              <tr className="bg-muted border-b border-primary/30 text-foreground text-xs">
                <th className="px-5 py-3.5 text-right font-semibold w-10">#</th>
                <th className="text-left px-5 py-3.5 font-semibold w-28">รหัส</th>
                <th className="text-left px-5 py-3.5 font-semibold">ชื่อ-สกุล</th>
                <th className="px-5 py-3.5 text-right font-semibold w-24">กรอกครบ</th>
                <th className="px-5 py-3.5 text-right font-semibold w-24">GPA</th>
                <th className="px-5 py-3.5 text-center font-semibold w-28">ระดับ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {homeroomStudents.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-muted-foreground">ยังไม่มีนักเรียนในห้องนี้</td></tr>
              ) : (
                homeroomStudents.map((s, idx) => {
                  const { gpa, color: gpaColor, label: statusLabel, complete, expected } = summaries.get(s.student_id)!;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedStudent(s)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedStudent(s); } }}
                      tabIndex={0}
                      aria-label={`ดูคะแนนและเกรดของ ${s.name}`}
                      className="hover:bg-muted transition-colors cursor-pointer focus-visible:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <td className="px-5 py-4 text-right text-muted-foreground text-sm">{idx + 1}</td>
                      <td className="px-5 py-4 font-semibold text-primary text-sm">{s.student_id}</td>
                      <td className="px-5 py-4 font-medium text-foreground">{s.name}</td>
                      <td className="px-5 py-4 text-right text-muted-foreground text-sm">{complete}/{expected} วิชา</td>
                      <td className="px-5 py-4 text-right">
                        <span className={`inline-block px-3 py-1 rounded-xl border font-semibold text-base ${gpaColor}`}>{gpa ?? "—"}</span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${gpaColor}`}>{statusLabel}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile */}
        <div className="md:hidden divide-y divide-border">
          {homeroomStudents.map((s, idx) => {
            const { gpa, color: gpaColor, label: statusLabel, complete, expected } = summaries.get(s.student_id)!;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStudent(s)}
                aria-label={`ดูคะแนนและเกรดของ ${s.name}`}
                className="w-full text-left p-4 flex items-center gap-3 bg-transparent border-0 cursor-pointer hover:bg-muted active:bg-muted transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground truncate">{s.name}</div>
                  <div className="text-xs text-primary font-semibold mt-0.5">{s.student_id} · กรอกครบ {complete}/{expected} วิชา</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className={`px-3 py-1 rounded-xl border font-semibold text-lg ${gpaColor}`}>{gpa ?? "—"}</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${gpaColor}`}>{statusLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rankings Loading or Error */}
      {!rankingsLoaded && activeSettingId && (
        <div className="ui-card p-8 text-center">
          <div aria-hidden="true" className="w-8 h-8 mx-auto mb-3 rounded-full border-2 border-border border-t-primary animate-spin" />
          <p className="text-sm text-muted-foreground font-semibold">กำลังโหลดข้อมูลอันดับ...</p>
          <p className="text-sm text-muted-foreground mt-2">หากใช้เวลานาน อาจเป็นเพราะข้อมูลเทอมนี้มีจำนวนมาก</p>
        </div>
      )}

      {/* Rankings Section */}
      {rankingsLoaded && rankingsData.length > 0 && (
        <RankingLists myClassroomId={myClassroomId} homeroomClassName={homeroomClass?.name} rankingsData={rankingsData} />
      )}

      {/* Rankings Empty State */}
      {rankingsLoaded && rankingsError && onRetryRankings && (
        <LoadError title="โหลดข้อมูลอันดับไม่สำเร็จ" onRetry={onRetryRankings} />
      )}

      {rankingsLoaded && !rankingsError && rankingsData.length === 0 && (
        <div className="ui-card p-8 text-center">
          <div className="mx-auto mb-3 flex justify-center text-muted-foreground">
            <svg className="w-8 h-8 text-status-warn" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">ไม่พบข้อมูลอันดับ</h3>
          <p className="text-sm text-muted-foreground mb-4">ยังไม่มีคะแนนของเทอมนี้</p>
          {onRetryRankings && (
            <button
              onClick={onRetryRankings}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer"
            >
              โหลดข้อมูลใหม่
            </button>
          )}
        </div>
      )}

      <StudentGradesModal
        student={selectedStudent}
        grades={grades}
        subjectsList={subjectsList}
        activeSettingId={selectedTermSettingId ?? null}
        currentTerm={displayTerm}
        midtermMax={midtermMax}
        finalMax={finalMax}
        gpa={selectedStudent ? calculateGPAForStudent(selectedStudent.student_id, selectedTermSettingId ?? undefined) : null}
        onClose={() => setSelectedStudent(null)}
      />
      </>
      )}
    </div>
  );
}
