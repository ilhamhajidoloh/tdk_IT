import { useState } from "react";
import { type DBStudent, type DBClassroom, type DBGrade, type DBSubject } from "../types";
import RankingLists, { type RankingRow } from "../RankingLists";
import StudentGradesModal from "../modals/StudentGradesModal";

interface HomeroomTabProps {
  homeroomClass: DBClassroom | null;
  homeroomStudents: DBStudent[];
  grades: DBGrade[];
  calculateGPAForStudent: (studentId: string, termSettingId?: number) => string;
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
}: HomeroomTabProps) {
  const [selectedStudent, setSelectedStudent] = useState<DBStudent | null>(null);

  if (!homeroomClass) {
    return (
      <div className="space-y-5">
        <div className="card-modern p-12 text-center animate-fade-in-up">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-slate-100 to-indigo-100 dark:to-indigo-500/10 flex items-center justify-center shadow-lg shadow-indigo-100/30">
            <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-bold text-foreground mb-1">ยังไม่ได้รับมอบหมายห้องประจำชั้น</h3>
          <p className="text-sm text-muted-foreground">กรุณาติดต่อแอดมินเพื่อให้ผูกข้อมูลครูประจำชั้น</p>
        </div>
      </div>
    );
  }

  const myClassroomId = homeroomClass.id;
  const selectedTermSettingId = rankingTermSettingId || activeSettingId;
  const selectedTermInfo = otherTermSettings.find(s => s.id === selectedTermSettingId);
  const displayTerm = selectedTermInfo ? `${selectedTermInfo.term}/${selectedTermInfo.academic_year}` : currentTerm;

  return (
    <div className="space-y-5">
      {/* Term Selector */}
      <div className="card-modern overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60">
          <h3 className="font-bold text-foreground text-sm">เลือกภาคเรียนที่ต้องการดูข้อมูล</h3>
          <p className="text-xs text-muted-foreground mt-0.5">ปีการศึกษา {otherTermSettings.length > 0 ? otherTermSettings[0].academic_year : ""}</p>
        </div>
        <div className="p-5 flex flex-wrap gap-2">
          {otherTermSettings.map(s => (
            <button
              key={s.id}
              onClick={() => setRankingTermSettingId(s.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold border transition-all duration-200 cursor-pointer ${
                rankingTermSettingId === s.id || (!rankingTermSettingId && s.id === activeSettingId)
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-500 shadow-lg shadow-indigo-200/40"
                  : "bg-card/80 text-foreground border-border/60 hover:border-indigo-300 hover:bg-indigo-50/60 dark:bg-indigo-500/10 hover:shadow-sm"
              }`}
            >
              เทอม {s.term}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 stagger-children">
        {[
          {
            label: "นักเรียนทั้งหมด",
            value: homeroomStudents.length,
            sub: `ชาย ${homeroomStudents.filter(s => s.gender === "male").length} · หญิง ${homeroomStudents.filter(s => s.gender === "female").length}`,
            gradient: "from-indigo-500 to-violet-600",
            shadowColor: "shadow-indigo-200/40",
            icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
          },
          { label: "GPA >= 3.0", value: homeroomStudents.filter(s => parseFloat(calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined)) >= 3.0).length, gradient: "from-emerald-500 to-teal-600", shadowColor: "shadow-emerald-200/40", icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" },
          { label: "GPA < 2.0", value: homeroomStudents.filter(s => parseFloat(calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined)) < 2.0 && parseFloat(calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined)) > 0).length, gradient: "from-amber-500 to-orange-600", shadowColor: "shadow-amber-200/40", icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" },
          { label: "GPA < 1.0", value: homeroomStudents.filter(s => {
            const gpa = parseFloat(calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined));
            const hasGrades = grades.some(g => g.student_id === s.student_id && g.term === displayTerm);
            return gpa < 1.0 && hasGrades;
          }).length, gradient: "from-rose-500 to-pink-600", shadowColor: "shadow-rose-200/40", icon: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
        ].map((card, i) => (
          <div key={i} className="card-modern p-4 animate-fade-in-up hover:scale-[1.02] transition-transform duration-200">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 bg-gradient-to-br ${card.gradient} shadow-lg ${card.shadowColor}`}>
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={card.icon} />
              </svg>
            </div>
            <div className="text-2xl font-extrabold text-foreground">{card.value}</div>
            <div className="text-xs text-muted-foreground font-medium mt-0.5">{card.label}</div>
            {"sub" in card && card.sub && (
              <div className="text-[11px] text-muted-foreground font-semibold mt-1">{card.sub}</div>
            )}
          </div>
        ))}
      </div>

      {/* Student Table */}
      <div className="card-modern overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60">
          <h3 className="font-bold text-foreground">
            รายชื่อนักเรียน · ห้อง {homeroomClass.name}
            {homeroomClass.name_thai && homeroomClass.name_thai !== homeroomClass.name && (
              <span className="text-xs text-muted-foreground font-normal ml-2">({homeroomClass.name_thai})</span>
            )}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            เกรดเฉลี่ยสะสม (GPA) เฉพาะวิชาหลัก · เทอม {selectedTermInfo?.term || ""} · กดที่นักเรียนเพื่อดูคะแนนและเกรดรายวิชา
          </p>
        </div>

        {/* Desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted border-b border-indigo-100/40 dark:border-indigo-500/25 text-foreground text-xs">
                <th className="px-5 py-3.5 text-center font-bold w-10">#</th>
                <th className="px-5 py-3.5 font-bold w-28">รหัส</th>
                <th className="px-5 py-3.5 font-bold">ชื่อ-สกุล</th>
                <th className="px-5 py-3.5 text-center font-bold w-24">จำนวนวิชา</th>
                <th className="px-5 py-3.5 text-center font-bold w-24">GPA</th>
                <th className="px-5 py-3.5 text-center font-bold w-28">ระดับ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {homeroomStudents.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-muted-foreground">ยังไม่มีนักเรียนในห้องนี้</td></tr>
              ) : (
                homeroomStudents.map((s, idx) => {
                  const gpa = calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined);
                  const gpaNum = parseFloat(gpa);
                  const subjectCount = grades.filter(g => g.student_id === s.student_id && g.term === displayTerm).length;
                  let gpaColor = "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30";
                  let statusLabel = "ดีเยี่ยม";
                  if (gpaNum < 1.0) { gpaColor = "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"; statusLabel = "ต้องปรับปรุง"; }
                  else if (gpaNum < 2.0) { gpaColor = "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30"; statusLabel = "พอใช้"; }
                  else if (gpaNum < 3.0) { gpaColor = "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"; statusLabel = "ดี"; }
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedStudent(s)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedStudent(s); } }}
                      tabIndex={0}
                      aria-label={`ดูคะแนนและเกรดของ ${s.name}`}
                      className="hover:bg-muted transition-colors cursor-pointer focus:outline-none focus-visible:bg-muted"
                    >
                      <td className="px-5 py-4 text-center text-muted-foreground text-xs">{idx + 1}</td>
                      <td className="px-5 py-4 font-bold text-indigo-600 dark:text-indigo-400 text-xs">{s.student_id}</td>
                      <td className="px-5 py-4 font-medium text-foreground">{s.name}</td>
                      <td className="px-5 py-4 text-center text-muted-foreground text-sm">{subjectCount}</td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-block px-3 py-1 rounded-xl border font-extrabold text-base ${gpaColor}`}>{gpa}</span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${gpaColor}`}>{statusLabel}</span>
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
            const gpa = calculateGPAForStudent(s.student_id, selectedTermSettingId ?? undefined);
            const gpaNum = parseFloat(gpa);
            const subjectCount = grades.filter(g => g.student_id === s.student_id && g.term === displayTerm).length;
            let gpaColor = "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30";
            let statusLabel = "ดีเยี่ยม";
            if (gpaNum < 1.0) { gpaColor = "bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"; statusLabel = "ต้องปรับปรุง"; }
            else if (gpaNum < 2.0) { gpaColor = "bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30"; statusLabel = "พอใช้"; }
            else if (gpaNum < 3.0) { gpaColor = "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"; statusLabel = "ดี"; }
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
                  <div className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">{s.student_id} · {subjectCount} วิชา</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className={`px-3 py-1 rounded-xl border font-extrabold text-lg ${gpaColor}`}>{gpa}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${gpaColor}`}>{statusLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rankings Loading or Error */}
      {!rankingsLoaded && activeSettingId && (
        <div className="card-modern p-8 text-center">
          <div className="relative w-12 h-12 mx-auto mb-3">
            <div className="absolute inset-0 rounded-full border-4 border-indigo-100/50 dark:border-indigo-500/25" />
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-indigo-500 border-r-violet-500 animate-spin" />
            <div className="absolute inset-2 rounded-full border-4 border-transparent border-b-cyan-400 border-l-indigo-400 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
          </div>
          <p className="text-sm text-muted-foreground font-semibold">กำลังโหลดข้อมูลอันดับ...</p>
          <p className="text-xs text-muted-foreground mt-2">หากใช้เวลานาน อาจเป็นเพราะข้อมูลเทอมนี้มีจำนวนมาก</p>
        </div>
      )}

      {/* Rankings Section */}
      {rankingsLoaded && rankingsData.length > 0 && (
        <RankingLists myClassroomId={myClassroomId} homeroomClassName={homeroomClass?.name} rankingsData={rankingsData} />
      )}

      {/* Rankings Empty State */}
      {rankingsLoaded && rankingsData.length === 0 && (
        <div className="card-modern p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-slate-100 to-amber-100 dark:to-amber-500/10 flex items-center justify-center shadow-lg shadow-amber-100/30">
            <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-lg font-bold text-foreground mb-1">ไม่พบข้อมูลอันดับ</h3>
          <p className="text-sm text-muted-foreground mb-4">อาจเป็นเพราะยังไม่มีคะแนนของเทอมนี้ หรือเกิดข้อผิดพลาดในการโหลดข้อมูล</p>
          {onRetryRankings && (
            <button
              onClick={onRetryRankings}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700 shadow-lg shadow-indigo-200/40 transition-all cursor-pointer"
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
        gpa={selectedStudent ? calculateGPAForStudent(selectedStudent.student_id, selectedTermSettingId ?? undefined) : "0.00"}
        onClose={() => setSelectedStudent(null)}
      />
    </div>
  );
}
