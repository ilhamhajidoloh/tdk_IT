import { useState, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { type SystemSetting, type DBStudent, type DBSubject, type DBGrade, type Tab } from "../types";
import SectionHeader from "../SectionHeader";
import TermSelector from "../TermSelector";
import ScoresTable, { gradeInfo, resultBadge } from "../ScoresTable";
import { assessScore, formatPercent, studentSubjects as subjectRowsFor, summarizeScores } from "@/app/lib/studentScore";
import { SegmentedControl, Button } from "../ui";
import Swal from "sweetalert2";

export { gradeInfo };

interface StudentScoresTabProps {
  settingsList: SystemSetting[];
  scoresSettingId: number | null;
  handleSelectScoresSetting: (id: number) => void;
  scoresLoading: boolean;
  scoresStudents: DBStudent[];
  scoresSubjects: DBSubject[];
  scoresGrades: DBGrade[];
  scoresClassrooms: {
    id: string;
    name: string;
    name_thai?: string | null;
    name_rumi?: string | null;
    name_jawi?: string | null;
  }[];
  scoresViewMode: "classroom" | "individual" | "subject";
  setScoresViewMode: (mode: "classroom" | "individual" | "subject") => void;
  scoresClassroomId: string;
  setScoresClassroomId: (id: string) => void;
  scoresSelectedStudentId: string;
  setScoresSelectedStudentId: (id: string) => void;
  token: string | null;
  onRefreshGrades: () => void;
  onNavigateTab?: (tab: Tab) => void;
}

export default function StudentScoresTab({
  settingsList,
  scoresSettingId,
  handleSelectScoresSetting,
  scoresLoading,
  scoresStudents,
  scoresSubjects,
  scoresGrades,
  scoresClassrooms,
  scoresViewMode,
  setScoresViewMode,
  scoresClassroomId,
  setScoresClassroomId,
  scoresSelectedStudentId,
  setScoresSelectedStudentId,
  token,
  onRefreshGrades,
  onNavigateTab,
}: StudentScoresTabProps) {
  const [showActivitySubjects, setShowActivitySubjects] = useState<boolean>(false);
  const [includeActivityInSum, setIncludeActivityInSum] = useState<boolean>(false);

  // States for Admin inline grading
  const [scoresSubjectId, setScoresSubjectId] = useState("");
  const [scoresSubjectClassroomId, setScoresSubjectClassroomId] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editScores, setEditScores] = useState<Record<string, { midterm: string; final: string }>>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleScoreChange = (val: string, max: number) => {
    if (val === "") return "";
    const num = Number(val);
    if (isNaN(num) || num < 0) return "0";
    if (num > max) return max.toString();
    return num.toString();
  };

  useEffect(() => {
    setIsEditing(false);
    setEditScores({});
  }, [scoresSelectedStudentId, scoresViewMode, scoresSettingId, scoresClassroomId]);

  const focusNextScore = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const col = e.currentTarget.dataset.scoreCol;
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>(`input[data-score-col="${col}"]`));
    const next = inputs[inputs.indexOf(e.currentTarget) + 1];
    next?.focus();
    next?.select();
  };

  const handleStartEdit = () => {
    const initialScores: Record<string, { midterm: string; final: string }> = {};
    studentSubjects.forEach(su => {
      const g = findGrade(selectedStudent!.student_id, su.name);
      initialScores[su.id] = {
        midterm: g?.midterm_score !== null && g?.midterm_score !== undefined ? g.midterm_score.toString() : "",
        final: g?.final_score !== null && g?.final_score !== undefined ? g.final_score.toString() : "",
      };
    });
    setEditScores(initialScores);
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!token || !selectedStudent || !scoresSettingId) return;
    const setting = settingsList.find(s => s.id === scoresSettingId);
    if (!setting) return;
    const termKey = `${setting.term}/${setting.academic_year}`;

    setIsSaving(true);
    try {
      const toSave: { subjectName: string; midterm: string; final: string }[] = [];

      studentSubjects.forEach(su => {
        const g = findGrade(selectedStudent.student_id, su.name);
        const isMidReadOnly = g !== undefined && g.midterm_score !== null;
        const isFinReadOnly = g !== undefined && g.final_score !== null;

        const draft = editScores[su.id] || { midterm: "", final: "" };

        const prevMid = g?.midterm_score !== null && g?.midterm_score !== undefined ? g.midterm_score.toString() : "";
        const prevFin = g?.final_score !== null && g?.final_score !== undefined ? g.final_score.toString() : "";

        const midVal = isMidReadOnly ? prevMid : draft.midterm;
        const finVal = isFinReadOnly ? prevFin : draft.final;

        const hasNewInput = (!isMidReadOnly && draft.midterm !== prevMid) || (!isFinReadOnly && draft.final !== prevFin);

        if (hasNewInput) {
          toSave.push({
            subjectName: su.name,
            midterm: midVal,
            final: finVal
          });
        }
      });

      if (toSave.length === 0) {
        setIsEditing(false);
        return;
      }

      const responses = await Promise.all(
        toSave.map(item =>
          fetch("/api/grades", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              student_id: selectedStudent.student_id,
              subject: item.subjectName,
              midterm_score: item.midterm === "" ? null : Number(item.midterm),
              final_score: item.final === "" ? null : Number(item.final),
              term: termKey
            })
          })
        )
      );

      const failed = responses.some(res => !res.ok);
      if (failed) {
        Swal.fire("ข้อผิดพลาด", "บันทึกคะแนนไม่สำเร็จบางรายการ", "error");
      } else {
        Swal.fire({
          title: "บันทึกสำเร็จ!",
          text: "บันทึกคะแนนส่วนที่ขาดเรียบร้อยแล้ว",
          icon: "success",
          timer: 1200,
          showConfirmButton: false
        });
        onRefreshGrades();
        setIsEditing(false);
      }
    } catch (err) {
      console.error(err);
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์", "error");
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!showActivitySubjects) {
      setIncludeActivityInSum(false);
    }
  }, [showActivitySubjects]);

  const findGrade = (studentCode: string, subjectName: string) =>
    scoresGrades.find(
      g => g.student_id === studentCode && g.subject?.trim().toLowerCase() === subjectName.trim().toLowerCase()
    );

  const classroomStudents = scoresStudents
    .filter(s => s.classroom_id === scoresClassroomId)
    .sort((a, b) => (a.student_number ?? 9999) - (b.student_number ?? 9999) || a.name.localeCompare(b.name, "th"));

  const scoresSetting = settingsList.find(s => s.id === scoresSettingId);
  const defaults = {
    midterm: Number(scoresSetting?.midterm_max_score ?? 50),
    final: Number(scoresSetting?.final_max_score ?? 50),
  };

  const gradedScoresSubjects = scoresSubjects.filter(
    su => assessScore(undefined, su, defaults).status !== "unscored"
  );

  const displaySubjects = gradedScoresSubjects.filter(
    su => showActivitySubjects || su.subject_type !== "activity"
  );

  const classroomSubjectsAll = displaySubjects
    .filter(su => su.classroom_ids?.includes(scoresClassroomId)
      && !(su.subject_type === "activity" && su.score_disabled_classroom_ids?.includes(scoresClassroomId)))
    .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th"));
  const classroomSubjectsGraded = classroomSubjectsAll.filter(su =>
    classroomStudents.some(s => findGrade(s.student_id, su.name))
  );
  // ถ้ายังไม่มีวิชาไหนถูกเก็บคะแนนเลย ให้แสดงวิชาทั้งหมดไปก่อน (จะได้เห็นว่ามีวิชาอะไรบ้าง)
  const classroomSubjects = classroomSubjectsGraded.length > 0 ? classroomSubjectsGraded : classroomSubjectsAll;

  const selectedStudent = scoresStudents.find(s => s.student_id === scoresSelectedStudentId);
  const rowsOf = (studentCode: string) =>
    subjectRowsFor(
      displaySubjects,
      scoresGrades.filter(g => g.student_id === studentCode),
      scoresStudents.find(s => s.student_id === studentCode)?.classroom_id,
    );
  const selectedRows = selectedStudent
    ? rowsOf(selectedStudent.student_id).sort(
        (a, b) => (a.subject.sort_order ?? 999) - (b.subject.sort_order ?? 999) || a.subject.name.localeCompare(b.subject.name, "th"))
    : [];
  const studentSubjects = selectedRows.map(row => row.subject);

  return (
    <div className="p-8 motion-panel-in">
      <SectionHeader
        icon="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
        color="blue"
        title="ดูคะแนนนักเรียน"
        subtitle="ดูคะแนนดิบรายวิชา ทั้งรายบุคคลและรายห้องเรียน"
      >
        {onNavigateTab && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => onNavigateTab("rankings")}
            >
              <span>ดูอันดับ</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button
              variant="secondary"
              onClick={() => onNavigateTab("yearly-average")}
            >
              <span>เฉลี่ยรวมทั้งปี</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </SectionHeader>

      <TermSelector
        settingsList={settingsList}
        selectedId={scoresSettingId}
        onSelect={handleSelectScoresSetting}
      />

      {!scoresSettingId ? (
        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
          กรุณาเลือกปีการศึกษา / เทอม ด้านบนก่อน
        </div>
      ) : scoresLoading ? (
        <div className="text-center py-12">
          <div className="inline-block w-8 h-8 border-4 border-indigo-200 dark:border-indigo-500/30 border-t-indigo-600 rounded-full animate-spin mb-3" />
          <p className="text-muted-foreground font-semibold text-sm">กำลังโหลดข้อมูลคะแนน...</p>
        </div>
      ) : (
        <div>
          {/* Mode Toggle & Activity Sum Toggle */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="w-full sm:w-80">
              <SegmentedControl
                ariaLabel="มุมมองคะแนน"
                value={scoresViewMode}
                onChange={setScoresViewMode}
                options={[
                  { value: "classroom", label: "รายห้องเรียน" },
                  { value: "subject", label: "รายวิชา" },
                  { value: "individual", label: "รายบุคคล" },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 p-2 bg-card rounded-xl border border-border shadow-sm">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-foreground">แสดงวิชากิจกรรม:</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showActivitySubjects}
                    onChange={(e) => setShowActivitySubjects(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              <div className="h-4 w-[1px] bg-border hidden sm:block" />

              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold transition-all ${showActivitySubjects ? 'text-foreground' : 'text-muted-foreground'}`}>รวมคะแนนวิชากิจกรรมในผลรวม:</span>
                <label className={`relative inline-flex items-center ${!showActivitySubjects ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={includeActivityInSum}
                    disabled={!showActivitySubjects}
                    onChange={(e) => setIncludeActivityInSum(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            </div>
          </div>

          {/* Classroom Picker (for classroom and individual modes) */}
          {scoresViewMode !== "subject" && (
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-subtle-foreground">ห้องเรียน:</span>
              {scoresClassrooms.length === 0 ? (
                <span className="text-xs text-subtle-foreground">ไม่มีห้องเรียนในเทอมนี้</span>
              ) : (
                scoresClassrooms.map(c => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setScoresClassroomId(c.id);
                      setScoresSelectedStudentId("");
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                      scoresClassroomId === c.id
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)] border-[var(--accent)]"
                        : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {c.name}{c.name_thai && c.name_thai !== c.name ? ` (${c.name_thai})` : ""}
                  </button>
                ))
              )}
            </div>
          )}

          {scoresViewMode === "subject" ? (
            (() => {
              const allSubjects = [...displaySubjects].sort(
                (a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th")
              );
              const subject = allSubjects.find(su => su.id === scoresSubjectId);
              const classroomMap = new Map(scoresClassrooms.map((c, idx) => [c.id, { c, idx }]));
              const subjectClassrooms = subject
                ? scoresClassrooms.filter(c =>
                    subject.classroom_ids?.includes(c.id) &&
                    !(subject.subject_type === "activity" && subject.score_disabled_classroom_ids?.includes(c.id))
                  )
                : [];
              const activeSubjectClassroomId = subjectClassrooms.some(c => c.id === scoresSubjectClassroomId)
                ? scoresSubjectClassroomId
                : "";
              const subjectStudents = subject
                ? scoresStudents
                    .filter(st => {
                      const cid = st.classroom_id ?? "";
                      if (!subject.classroom_ids?.includes(cid)) return false;
                      if (subject.subject_type === "activity" && subject.score_disabled_classroom_ids?.includes(cid)) {
                        return false;
                      }
                      if (activeSubjectClassroomId && cid !== activeSubjectClassroomId) return false;
                      return true;
                    })
                    .sort((a, b) => {
                      const cA = classroomMap.get(a.classroom_id ?? "")?.idx ?? 9999;
                      const cB = classroomMap.get(b.classroom_id ?? "")?.idx ?? 9999;
                      if (cA !== cB) return cA - cB;
                      return (a.student_number ?? 9999) - (b.student_number ?? 9999) || a.name.localeCompare(b.name, "th");
                    })
                : [];
              const rows = subject
                ? subjectStudents.map(st => ({
                    st,
                    classroomName: classroomMap.get(st.classroom_id ?? "")?.c.name ?? "—",
                    result: assessScore(findGrade(st.student_id, subject.name), subject, defaults),
                  }))
                : [];
              const graded = rows.filter(r => r.result.status === "graded");
              const pendingCount = rows.filter(r => r.result.status === "pending").length;
              const average = graded.length > 0
                ? graded.reduce((sum, r) => sum + (r.result.status === "graded" ? r.result.percent : 0), 0) / graded.length
                : null;

              return (
                <div>
                  <div className="mb-6 flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="scores-subject-select" className="text-xs font-bold text-subtle-foreground">รายวิชา:</label>
                      <select
                        id="scores-subject-select"
                        value={subject ? subject.id : ""}
                        onChange={e => {
                          setScoresSubjectId(e.target.value);
                          setScoresSubjectClassroomId("");
                        }}
                        className="min-h-[44px] max-w-full px-4 py-2 rounded-xl text-sm font-semibold border border-border bg-card text-foreground cursor-pointer"
                      >
                        <option value="">-- เลือกรายวิชา --</option>
                        {allSubjects.map(su => (
                          <option key={su.id} value={su.id}>
                            {su.name}{su.subject_type === "activity" ? " (กิจกรรม)" : ""}
                          </option>
                        ))}
                      </select>
                      <span className="text-xs text-subtle-foreground tabular-nums">{allSubjects.length} วิชา</span>
                    </div>

                    {subject && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="scores-subject-classroom-select" className="text-xs font-bold text-subtle-foreground">ชั้นเรียน:</label>
                        <select
                          id="scores-subject-classroom-select"
                          value={activeSubjectClassroomId}
                          onChange={e => setScoresSubjectClassroomId(e.target.value)}
                          className="min-h-[44px] max-w-full px-4 py-2 rounded-xl text-sm font-semibold border border-border bg-card text-foreground cursor-pointer"
                        >
                          <option value="">ทุกชั้นเรียน ({subjectClassrooms.length} ห้อง)</option>
                          {subjectClassrooms.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name}{c.name_thai && c.name_thai !== c.name ? ` (${c.name_thai})` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {!subject ? (
                    <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                      {allSubjects.length === 0 ? "ยังไม่มีรายวิชาในเทอมนี้" : "กรุณาเลือกรายวิชาก่อน"}
                    </div>
                  ) : subjectStudents.length === 0 ? (
                    <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                      ไม่มีนักเรียนที่เรียนวิชานี้
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="card-modern px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-bold text-foreground">{subject.name}</div>
                          {(subject.name_rumi || subject.name_jawi) && (
                            <div className="text-xs text-muted-foreground">{[subject.name_rumi, subject.name_jawi].filter(Boolean).join(" · ")}</div>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          มีคะแนน {graded.length}/{rows.length} คน
                          {pendingCount > 0 && ` · รอคะแนน ${pendingCount} คน`}
                          {average !== null && ` · เฉลี่ย ${formatPercent(average)}`}
                        </div>
                      </div>
                      <div className="card-modern overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-muted text-muted-foreground text-xs">
                            <tr>
                              <th className="px-3 py-2.5 text-center font-bold w-14">เลขที่</th>
                              <th className="px-3 py-2.5 text-left font-bold">นักเรียน</th>
                              <th className="px-3 py-2.5 text-left font-bold">ชั้นเรียน</th>
                              <th className="px-3 py-2.5 text-right font-bold w-28">เก็บคะแนน</th>
                              <th className="px-3 py-2.5 text-right font-bold w-28">สอบปลายภาค</th>
                              <th className="px-3 py-2.5 text-right font-bold w-24">รวม</th>
                              <th className="px-3 py-2.5 text-center font-bold w-20">เกรด</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {rows.map(({ st, classroomName, result }) => {
                              const info = resultBadge(result);
                              return (
                                <tr key={st.id} className="hover:bg-muted transition-colors">
                                  <td className="px-3 py-2.5 text-center text-xs tabular-nums">{st.student_number ?? "—"}</td>
                                  <td className="px-3 py-2.5">
                                    <div className="font-semibold text-foreground text-xs">{st.name}</div>
                                    <div className="text-xs text-muted-foreground tabular-nums">{st.student_id}</div>
                                  </td>
                                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{classroomName}</td>
                                  <td className="px-3 py-2.5 text-right text-xs tabular-nums">{result.mid ?? "—"}/{result.midMax}</td>
                                  <td className="px-3 py-2.5 text-right text-xs tabular-nums">{result.fin ?? "—"}/{result.finMax}</td>
                                  <td className="px-3 py-2.5 text-right text-xs font-bold tabular-nums">
                                    {result.status === "graded" ? `${result.total}/${result.max}` : result.status === "pending" ? "รอคะแนน" : "—"}
                                  </td>
                                  <td className="px-3 py-2.5 text-center">
                                    <span className={`inline-block px-2 py-0.5 rounded-lg text-xs font-bold border ${info.badge}`}>{info.letter}</span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          ) : !scoresClassroomId ? (
            <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
              กรุณาเลือกห้องเรียนก่อน
            </div>
          ) : scoresViewMode === "classroom" ? (
            classroomStudents.length === 0 || classroomSubjects.length === 0 ? (
              <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                {classroomStudents.length === 0 ? "ไม่มีนักเรียนในห้องนี้" : "ยังไม่มีวิชาที่กำหนดให้ห้องนี้"}
              </div>
            ) : (
              <ScoresTable
                students={classroomStudents}
                subjects={classroomSubjects}
                rowsOf={rowsOf}
                includeActivityInSum={includeActivityInSum}
                defaults={defaults}
                totalColumnLabel="รวม"
              />
            )
          ) : (
            <div>
              {/* Individual: student picker */}
              <div className="mb-6 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-subtle-foreground">นักเรียน:</span>
                <select
                  value={scoresSelectedStudentId}
                  onChange={e => setScoresSelectedStudentId(e.target.value)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border border-border bg-card text-foreground cursor-pointer"
                >
                  <option value="">-- เลือกนักเรียน --</option>
                  {classroomStudents.map(s => (
                    <option key={s.id} value={s.student_id}>
                      {s.student_number ? `${s.student_number}. ` : ""}{s.name} ({s.student_id})
                    </option>
                  ))}
                </select>
              </div>

              {!selectedStudent ? (
                <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                  กรุณาเลือกนักเรียนก่อน
                </div>
              ) : studentSubjects.length === 0 ? (
                <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                  ไม่มีรายวิชาสำหรับนักเรียนคนนี้
                </div>
              ) : (
                (() => {
                  const summary = summarizeScores(selectedRows, defaults, { includeActivities: includeActivityInSum });
                  const rows = selectedRows.map(({ subject: su, grade: g }) => {
                    const result = assessScore(g, su, defaults);
                    const sumText = result.status === "graded" ? `${result.total}/${result.max}` : result.status === "pending" ? "รอคะแนน" : "—";
                    return { su, result, sumText, mid: result.mid ?? "—", fin: result.fin ?? "—", midMax: result.midMax, finalMax: result.finMax };
                  });

                  return (
                    <div className="space-y-5">
                      <div className="card-modern px-6 py-5 flex items-center justify-between gap-5 relative overflow-hidden">
                        <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
                        <div className="flex items-center gap-5">
                          <div className={`text-3xl font-bold tabular-nums ${summary.percentage === null ? "text-muted-foreground" : gradeInfo(summary.percentage).color}`}>{formatPercent(summary.percentage)}</div>
                          <div>
                            <div className="font-bold text-foreground">{selectedStudent.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {selectedStudent.student_id} · {summary.total}/{summary.max} คะแนนรวม
                              {summary.pending > 0 && ` · รอคะแนน ${summary.pending} วิชา ไม่นับในคะแนนรวม`}
                            </div>
                          </div>
                        </div>
                        {/* Edit Buttons for Admin */}
                        <div className="hidden">
                          {isEditing ? (
                            <>
                              <Button onClick={handleSave} loading={isSaving}>
                                บันทึกคะแนน
                              </Button>
                              <button
                                onClick={() => setIsEditing(false)}
                                disabled={isSaving}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-muted hover:bg-muted/80 text-foreground cursor-pointer border-0 transition-all"
                              >
                                ยกเลิก
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={handleStartEdit}
                              className="px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-white cursor-pointer border-0 shadow-md transition-all flex items-center gap-1.5"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                              แก้ไขคะแนน (ส่วนที่ขาด)
                            </button>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-muted-foreground">เติมคะแนนที่ขาดได้จาก จัดการวิชาเรียน</div>
                      </div>

                      <>
                      <div className="hidden card-modern overflow-hidden md:block">
                        <table className="w-full text-sm">
                          <thead className="bg-muted text-muted-foreground text-xs">
                            <tr>
                              <th className="px-4 py-2.5 text-left font-bold">รายวิชา</th>
                              <th className="px-4 py-2.5 text-center font-bold w-28">เก็บคะแนน</th>
                              <th className="px-4 py-2.5 text-center font-bold w-28">สอบปลายภาค</th>
                              <th className="px-4 py-2.5 text-center font-bold w-24">รวม</th>
                              <th className="px-4 py-2.5 text-center font-bold w-20">เกรด</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {rows.map(({ su, result, sumText, mid, fin, midMax: mMax, finalMax: fMax }) => {
                              const g = findGrade(selectedStudent.student_id, su.name);
                              const isMidReadOnly = g !== undefined && g.midterm_score !== null;
                              const isFinReadOnly = g !== undefined && g.final_score !== null;

                              const draft = editScores[su.id] || { midterm: "", final: "" };
                              const draftMid = isMidReadOnly ? (g?.midterm_score ?? 0) : (Number(draft.midterm) || 0);
                              const draftFin = isFinReadOnly ? (g?.final_score ?? 0) : (Number(draft.final) || 0);
                              const draftSum = draftMid + draftFin;
                              const max = result.max;
                              const info = isEditing
                                ? gradeInfo(max > 0 ? (draftSum / max) * 100 : 0)
                                : resultBadge(result);

                              return (
                                <tr key={su.id} className="hover:bg-muted transition-colors">
                                  <td className="px-4 py-2.5">
                                    <div className="font-semibold text-foreground text-xs">{su.name}</div>
                                    {(su.name_rumi || su.name_jawi) && (
                                      <div className="text-xs text-muted-foreground font-medium">
                                        {[su.name_rumi, su.name_jawi].filter(Boolean).join(" · ")}
                                      </div>
                                    )}
                                    {su.subject_type === "activity" && (
                                      <span className="inline-block mt-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                                        กิจกรรม
                                      </span>
                                    )}
                                  </td>
                                  
                                  {/* Midterm Cell */}
                                  <td className="px-4 py-2 text-center text-xs">
                                    {isEditing ? (
                                      isMidReadOnly ? (
                                        <span className="font-semibold text-muted-foreground/60 bg-muted/40 px-2.5 py-1 rounded-lg border border-border">{g.midterm_score}/{mMax}</span>
                                      ) : (
                                        <input
                                          type="number"
                                          min="0"
                                          max={mMax}
                                          data-score-col="midterm"
                                          onKeyDown={focusNextScore}
                                          value={draft.midterm}
                                          onChange={e => setEditScores(prev => ({
                                            ...prev,
                                            [su.id]: {
                                              ...prev[su.id],
                                              midterm: handleScoreChange(e.target.value, mMax)
                                            }
                                          }))}
                                          placeholder={`0-${mMax}`}
                                          className="input-modern w-20 text-center px-1.5 py-1 text-xs font-semibold focus:ring-1 focus:ring-indigo-400"
                                        />
                                      )
                                    ) : (
                                      `${mid}/${mMax}`
                                    )}
                                  </td>

                                  {/* Final Cell */}
                                  <td className="px-4 py-2 text-center text-xs">
                                    {isEditing ? (
                                      isFinReadOnly ? (
                                        <span className="font-semibold text-muted-foreground/60 bg-muted/40 px-2.5 py-1 rounded-lg border border-border">{g.final_score}/{fMax}</span>
                                      ) : (
                                        <input
                                          type="number"
                                          min="0"
                                          max={fMax}
                                          data-score-col="final"
                                          onKeyDown={focusNextScore}
                                          value={draft.final}
                                          onChange={e => setEditScores(prev => ({
                                            ...prev,
                                            [su.id]: {
                                              ...prev[su.id],
                                              final: handleScoreChange(e.target.value, fMax)
                                            }
                                          }))}
                                          placeholder={`0-${fMax}`}
                                          className="input-modern w-20 text-center px-1.5 py-1 text-xs font-semibold focus:ring-1 focus:ring-indigo-400"
                                        />
                                      )
                                    ) : (
                                      `${fin}/${fMax}`
                                    )}
                                  </td>

                                  <td className="px-4 py-2.5 text-center text-xs font-bold">
                                    {isEditing ? `${draftSum}/${max}` : sumText}
                                  </td>

                                  <td className="px-4 py-2.5 text-center">
                                    <span className={`inline-block px-2 py-0.5 rounded-lg text-xs font-bold border ${info.badge}`}>
                                      {info.letter}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="space-y-3 md:hidden">
                        {rows.map(({ su, result, sumText, mid, fin, midMax, finalMax }) => {
                          const info = resultBadge(result);
                          return <article key={su.id} className="card-modern p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate font-bold text-foreground">{su.name}</div>{(su.name_rumi || su.name_jawi) && <div className="truncate text-xs text-muted-foreground">{[su.name_rumi, su.name_jawi].filter(Boolean).join(" / ")}</div>}</div><span className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-bold ${info.badge}`}>{info.letter}</span></div><div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs"><div><div className="text-muted-foreground">เก็บ</div><div className="mt-1 font-bold text-foreground">{mid}/{midMax}</div></div><div><div className="text-muted-foreground">ปลายภาค</div><div className="mt-1 font-bold text-foreground">{fin}/{finalMax}</div></div><div><div className="text-muted-foreground">รวม</div><div className="mt-1 font-bold text-foreground">{sumText}</div></div></div></article>;
                        })}
                      </div>
                      </>
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
