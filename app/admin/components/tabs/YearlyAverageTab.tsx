import { useState, useEffect, useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { type SystemSetting, type RankingRow, type DBSubject, type DBGrade, type Tab } from "../types";
import { rankOrder } from "../../../lib/studentScore";
import SectionHeader from "../SectionHeader";
import RankingGrid from "../RankingGrid";
import ScoresTable, { gradeInfo, resultBadge } from "../ScoresTable";
import { assessScore, formatPercent, summarizeScores } from "@/app/lib/studentScore";
import { SegmentedControl, Button } from "../ui";

interface YearlyAverageTabProps {
  settingsList: SystemSetting[];
  yearlyAvgSettingId: number | null;
  handleSelectYearlyAvgSetting: (id: number) => void;
  yearlyAvgLoading: boolean;
  yearlyAvgAvailable: boolean;
  yearlyAvgReason: string;
  yearlyAvgData: RankingRow[];
  yearlyAvgSubjects: DBSubject[];
  yearlyAvgGrades: DBGrade[];
  yearlyAvgClassroomFilter: string;
  setYearlyAvgClassroomFilter: (filter: string) => void;
  token: string | null;
  loadYearlyAverage: (settingId: number, token: string) => void;
  handleOpenExportScoreModal: (
    classroomId?: string,
    studentId?: string,
    mode?: "classroom" | "individual",
    type?: "term" | "yearly"
  ) => void;
  onNavigateTab?: (tab: Tab) => void;
}

export default function YearlyAverageTab({
  settingsList,
  yearlyAvgSettingId,
  handleSelectYearlyAvgSetting,
  yearlyAvgLoading,
  yearlyAvgAvailable,
  yearlyAvgReason,
  yearlyAvgData,
  yearlyAvgSubjects,
  yearlyAvgGrades,
  yearlyAvgClassroomFilter,
  setYearlyAvgClassroomFilter,
  token,
  loadYearlyAverage,
  handleOpenExportScoreModal,
  onNavigateTab,
}: YearlyAverageTabProps) {
  const [innerTab, setInnerTab] = useState<"rankings" | "scores">("rankings");
  const [scoresViewMode, setScoresViewMode] = useState<"classroom" | "individual">("classroom");
  const [scoresClassroomId, setScoresClassroomId] = useState<string>("");
  const [scoresSelectedStudentId, setScoresSelectedStudentId] = useState<string>("");
  const [showActivitySubjects, setShowActivitySubjects] = useState<boolean>(false);
  const [includeActivityInSum, setIncludeActivityInSum] = useState<boolean>(false);

  useEffect(() => {
    if (!showActivitySubjects) setIncludeActivityInSum(false);
  }, [showActivitySubjects]);

  const classrooms = useMemo(() => {
    const map = new Map<string, { id: string; name: string; name_thai?: string | null }>();
    yearlyAvgData.forEach((r) => {
      if (r.classroom_id && r.classroom_name && !map.has(r.classroom_id)) {
        map.set(r.classroom_id, {
          id: r.classroom_id,
          name: r.classroom_name,
          name_thai: r.classroom_name_thai,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "th"));
  }, [yearlyAvgData]);

  useEffect(() => {
    if (classrooms.length === 0) {
      setScoresClassroomId("");
      setScoresSelectedStudentId("");
      return;
    }
    if (!scoresClassroomId || !classrooms.some((c) => c.id === scoresClassroomId)) {
      setScoresClassroomId(classrooms[0].id);
      setScoresSelectedStudentId("");
    }
  }, [classrooms, scoresClassroomId]);

  const findGrade = (studentCode: string, subjectName: string) =>
    yearlyAvgGrades.find(
      (g) => g.student_id === studentCode && g.subject?.trim().toLowerCase() === subjectName.trim().toLowerCase()
    );

  const classroomStudents = useMemo(
    () =>
      yearlyAvgData
        .filter((s) => s.classroom_id === scoresClassroomId)
        .sort((a, b) => (a.student_number ?? 9999) - (b.student_number ?? 9999) || a.student_name.localeCompare(b.student_name, "th")),
    [yearlyAvgData, scoresClassroomId]
  );

  const tableStudents = useMemo(
    () =>
      classroomStudents.map((s) => ({
        id: s.student_id,
        student_id: s.student_id,
        name: s.student_name,
      })),
    [classroomStudents]
  );

  const gradedSubjects = useMemo(
    () => yearlyAvgSubjects.filter((su) => (Number(su.midterm_max_score) || 0) + (Number(su.final_max_score) || 0) > 0),
    [yearlyAvgSubjects]
  );

  const displaySubjects = useMemo(
    () => gradedSubjects.filter((su) => showActivitySubjects || su.subject_type !== "activity"),
    [gradedSubjects, showActivitySubjects]
  );

  const classroomSubjectsAll = useMemo(
    () =>
      displaySubjects
        .filter((su) => !su.classroom_ids || su.classroom_ids.length === 0 || su.classroom_ids.includes(scoresClassroomId))
        .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th")),
    [displaySubjects, scoresClassroomId]
  );

  const classroomSubjectsGraded = classroomSubjectsAll.filter((su) =>
    classroomStudents.some((s) => findGrade(s.student_id, su.name))
  );
  const classroomSubjects = classroomSubjectsGraded.length > 0 ? classroomSubjectsGraded : classroomSubjectsAll;

  const selectedStudent = yearlyAvgData.find((s) => s.student_id === scoresSelectedStudentId);
  // The yearly figures arrive already added up, with each student's own maxima.
  const defaults = { midterm: 0, final: 0 };
  const rowsOf = (studentCode: string) =>
    yearlyAvgGrades
      .filter((g) => g.student_id === studentCode)
      .flatMap((grade) => {
        const su = displaySubjects.find((s) => s.name.trim().toLowerCase() === grade.subject?.trim().toLowerCase());
        if (!su) return [];
        const subject = {
          ...su,
          midterm_max_score: grade.midterm_max_score ?? su.midterm_max_score,
          final_max_score: grade.final_max_score ?? su.final_max_score,
        };
        return [{ subject, grade }];
      });
  const selectedRows = selectedStudent
    ? rowsOf(selectedStudent.student_id).sort(
        (a, b) => (a.subject.sort_order ?? 999) - (b.subject.sort_order ?? 999) || a.subject.name.localeCompare(b.subject.name, "th"))
    : [];
  return (
    <div className="p-8 motion-panel-in">
      <SectionHeader
        icon="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        color="purple"
        title="เฉลี่ยรวมทั้งปีการศึกษา"
        subtitle="คำนวณคะแนนและ GPA จากทั้ง 2 เทอมของปีการศึกษารวมกัน"
      >
        <div className="flex gap-2">
          {yearlyAvgAvailable && (
            <button
              onClick={() => {
                handleOpenExportScoreModal(undefined, undefined, "individual", "yearly");
              }}
              className="bg-primary hover:bg-primary-hover text-white px-4 py-2 rounded-xl font-semibold shadow-md transition-all flex items-center gap-2 border-0 cursor-pointer text-sm"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              พิมพ์รายงานเฉลี่ยทั้งปี
            </button>
          )}
          <button
            onClick={() => {
              if (yearlyAvgSettingId && token) loadYearlyAverage(yearlyAvgSettingId, token);
            }}
            disabled={!yearlyAvgSettingId}
            className="bg-primary hover:bg-primary-hover disabled:bg-muted disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl font-medium shadow-md transition-all flex items-center gap-2 border-0 cursor-pointer text-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            รีเฟรชข้อมูล
          </button>
        </div>
      </SectionHeader>

      {/* Year Selector */}
      {(() => {
        if (settingsList.length === 0) {
          return (
            <div className="mb-6 px-5 py-4 rounded-2xl border border-dashed border-border bg-muted text-sm text-subtle-foreground">
              ยังไม่มีปีการศึกษาในระบบ กรุณาเพิ่มที่แท็บ ตั้งค่าระบบ
            </div>
          );
        }

        // Group settings by academic year
        const yearsMap = new Map<string, typeof settingsList[0]>();
        settingsList.forEach(s => {
          const existing = yearsMap.get(s.academic_year);
          if (!existing) {
            yearsMap.set(s.academic_year, s);
          } else {
            // Prefer active term, then higher term number
            if (s.is_active || (!existing.is_active && Number(s.term) > Number(existing.term))) {
              yearsMap.set(s.academic_year, s);
            }
          }
        });

        const uniqueYears = Array.from(yearsMap.values()).sort((a, b) => b.academic_year.localeCompare(a.academic_year));
        const selectedSetting = settingsList.find(s => s.id === yearlyAvgSettingId);
        const selectedYear = selectedSetting?.academic_year || null;

        return (
          <div className="mb-6 p-3.5 rounded-2xl border border-border/80 bg-muted">
            <div className="text-xs font-bold text-subtle-foreground uppercase tracking-wider mb-2.5 px-1">
              เลือกปีการศึกษา
            </div>
            <div className="flex flex-wrap gap-2">
              {uniqueYears.map((y) => {
                const isSelected = selectedYear === y.academic_year;
                return (
                  <button
                    key={y.id}
                    onClick={() => handleSelectYearlyAvgSetting(y.id)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all border cursor-pointer ${
                      isSelected
                        ? "bg-primary text-white border-purple-600 shadow-lg shadow-purple-200/50"
                        : "bg-card text-muted-foreground border-border hover:border-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20 hover:shadow-sm"
                    }`}
                  >
                    ปีการศึกษา {y.academic_year}
                    {y.is_active && (
                      <span
                        className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${
                          isSelected
                            ? "bg-card/20 text-white"
                            : "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {!yearlyAvgSettingId ? (
        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
          กรุณาเลือกปีการศึกษา / เทอม ด้านบนก่อน
        </div>
      ) : yearlyAvgLoading ? (
        <div className="text-center py-12">
          <div className="inline-block w-8 h-8 border-4 border-purple-200 dark:border-purple-500/30 border-t-purple-600 rounded-full animate-spin mb-3" />
          <p className="text-muted-foreground font-semibold text-sm">กำลังคำนวณเฉลี่ยรวม...</p>
        </div>
      ) : !yearlyAvgAvailable ? (
        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
          {yearlyAvgReason || "ยังไม่มีคะแนนครบทั้ง 2 เทอมของปีการศึกษานี้"}
        </div>
      ) : yearlyAvgData.length === 0 ? (
        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
          ไม่มีข้อมูลนักเรียนสำหรับการคำนวณรวม
        </div>
      ) : (
        (() => {
          const classroomMap = new Map<string, { name: string; name_thai?: string | null }>();
          yearlyAvgData.forEach((r) => {
            if (r.classroom_name && !classroomMap.has(r.classroom_name)) {
              classroomMap.set(r.classroom_name, { name: r.classroom_name, name_thai: r.classroom_name_thai });
            }
          });
          const filtered =
            yearlyAvgClassroomFilter === "all"
              ? yearlyAvgData
              : yearlyAvgData.filter((r) => r.classroom_name === yearlyAvgClassroomFilter);
          const classroomSorted = [...filtered].sort(
            (a, b) => rankOrder(a.classroom_rank) - rankOrder(b.classroom_rank) || b.percentage - a.percentage
          );
          const schoolSorted = [...filtered].sort(
            (a, b) => rankOrder(a.school_rank) - rankOrder(b.school_rank) || b.percentage - a.percentage
          );

          return (
            <div>
              {/* Inner Sub-Tabs */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                <div className="w-full sm:w-80">
                  <SegmentedControl
                    ariaLabel="มุมมองเฉลี่ยทั้งปี"
                    value={innerTab}
                    onChange={setInnerTab}
                    options={[
                      { value: "rankings", label: "จัดอันดับเฉลี่ยทั้งปี" },
                      { value: "scores", label: "ดูคะแนนเฉลี่ยทั้งปี" },
                    ]}
                  />
                </div>
                {onNavigateTab && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => onNavigateTab("student-scores")}
                    >
                      <span>ดูคะแนนรายเทอม</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => onNavigateTab("rankings")}
                    >
                      <span>ดูอันดับ</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {innerTab === "rankings" ? (
                <div>
                  {/* Classroom Filter */}
                  <div className="mb-6 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-subtle-foreground uppercase tracking-wider">
                      กรองห้องเรียน:
                    </span>
                    <button
                      onClick={() => setYearlyAvgClassroomFilter("all")}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                        yearlyAvgClassroomFilter === "all"
                          ? "bg-[var(--accent)] text-[var(--accent-foreground)] border-[var(--accent)]"
                          : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                      }`}
                    >
                      ทั้งหมด
                    </button>
                    {Array.from(classroomMap.values()).map((c) => (
                      <button
                        key={c.name}
                        onClick={() => setYearlyAvgClassroomFilter(c.name)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                          yearlyAvgClassroomFilter === c.name
                            ? "bg-[var(--accent)] text-[var(--accent-foreground)] border-[var(--accent)]"
                            : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {c.name}{c.name_thai && c.name_thai !== c.name ? ` (${c.name_thai})` : ""}
                      </button>
                    ))}
                  </div>

                  <RankingGrid
                    classroomSorted={classroomSorted}
                    schoolSorted={schoolSorted}
                    classroomCount={filtered.length}
                    schoolCount={yearlyAvgData.length}
                    subtitleSuffix=" · รวม 2 เทอม"
                  />
                </div>
              ) : (
                <div>
                  {/* Mode Toggle & Activity Sum Toggle */}
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="w-full sm:w-64">
                      <SegmentedControl
                        ariaLabel="มุมมองคะแนนเฉลี่ยทั้งปี"
                        value={scoresViewMode}
                        onChange={setScoresViewMode}
                        options={[
                          { value: "classroom", label: "รายห้องเรียน" },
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
                        <span className={`text-xs font-bold transition-all ${showActivitySubjects ? "text-foreground" : "text-muted-foreground"}`}>
                          รวมคะแนนวิชากิจกรรมในผลรวม:
                        </span>
                        <label className={`relative inline-flex items-center ${!showActivitySubjects ? "cursor-not-allowed" : "cursor-pointer"}`}>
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

                  {/* Classroom Picker */}
                  <div className="mb-6 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-subtle-foreground">ห้องเรียน:</span>
                    {classrooms.length === 0 ? (
                      <span className="text-xs text-subtle-foreground">ไม่มีห้องเรียนในปีการศึกษานี้</span>
                    ) : (
                      classrooms.map((c) => (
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

                  {!scoresClassroomId ? (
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
                        students={tableStudents}
                        subjects={classroomSubjects}
                        rowsOf={rowsOf}
                        includeActivityInSum={includeActivityInSum}
                        defaults={defaults}
                        totalColumnLabel="รวม (2 เทอม)"
                        showSubjectSubtitles
                      />
                    )
                  ) : (
                    <div>
                      <div className="mb-6 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-subtle-foreground">นักเรียน:</span>
                        <select
                          value={scoresSelectedStudentId}
                          onChange={(e) => setScoresSelectedStudentId(e.target.value)}
                          className="px-4 py-2 rounded-xl text-sm font-semibold border border-border bg-card text-foreground cursor-pointer"
                        >
                          <option value="">-- เลือกนักเรียน --</option>
                          {classroomStudents.map((s) => (
                            <option key={s.student_id} value={s.student_id}>
                              {s.student_number ? `${s.student_number}. ` : ""}{s.student_name} ({s.student_id})
                            </option>
                          ))}
                        </select>
                      </div>

                      {!selectedStudent ? (
                        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                          กรุณาเลือกนักเรียนก่อน
                        </div>
                      ) : selectedRows.length === 0 ? (
                        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                          ไม่มีรายวิชาสำหรับนักเรียนคนนี้
                        </div>
                      ) : (
                        (() => {
                          const summary = summarizeScores(selectedRows, defaults, { includeActivities: includeActivityInSum });
                          const rows = selectedRows.map(({ subject: su, grade }) => {
                            const result = assessScore(grade, su, defaults);
                            const sumText = result.status === "graded" ? `${result.total}/${result.max}` : result.status === "pending" ? "รอคะแนน" : "—";
                            return { su, result, sumText, mid: result.mid ?? "—", fin: result.fin ?? "—", mMax: result.midMax, fMax: result.finMax };
                          });

                          return (
                            <div className="space-y-5">
                              <div className="card-modern px-6 py-5 flex items-center justify-between gap-5 relative overflow-hidden">
                                <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
                                <div className="flex items-center gap-5">
                                  <div className={`text-3xl font-bold tabular-nums ${summary.percentage === null ? "text-muted-foreground" : gradeInfo(summary.percentage).color}`}>{formatPercent(summary.percentage)}</div>
                                  <div>
                                    <div className="font-bold text-foreground">{selectedStudent.student_name}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {selectedStudent.student_id} · {summary.total}/{summary.max} คะแนนรวม (2 เทอม)
                                      {summary.pending > 0 && ` · รอคะแนน ${summary.pending} วิชา ไม่นับในคะแนนรวม`}
                                    </div>
                                  </div>
                                </div>
                              </div>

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
                                    {rows.map(({ su, result, sumText, mid, fin, mMax, fMax }) => {
                                      const info = resultBadge(result);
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
                                          <td className="px-4 py-2 text-center text-xs">{mid}/{mMax}</td>
                                          <td className="px-4 py-2 text-center text-xs">{fin}/{fMax}</td>
                                          <td className="px-4 py-2.5 text-center text-xs font-bold">{sumText}</td>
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
                                {rows.map(({ su, result, sumText, mid, fin, mMax, fMax }) => {
                                  const info = resultBadge(result);
                                  return (
                                    <article key={su.id} className="card-modern p-4">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <div className="truncate font-bold text-foreground">{su.name}</div>
                                          {(su.name_rumi || su.name_jawi) && (
                                            <div className="truncate text-xs text-muted-foreground">
                                              {[su.name_rumi, su.name_jawi].filter(Boolean).join(" / ")}
                                            </div>
                                          )}
                                        </div>
                                        <span className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-bold ${info.badge}`}>{info.letter}</span>
                                      </div>
                                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs">
                                        <div>
                                          <div className="text-muted-foreground">เก็บ</div>
                                          <div className="mt-1 font-bold text-foreground">{mid}/{mMax}</div>
                                        </div>
                                        <div>
                                          <div className="text-muted-foreground">ปลายภาค</div>
                                          <div className="mt-1 font-bold text-foreground">{fin}/{fMax}</div>
                                        </div>
                                        <div>
                                          <div className="text-muted-foreground">รวม</div>
                                          <div className="mt-1 font-bold text-foreground">{sumText}</div>
                                        </div>
                                      </div>
                                    </article>
                                  );
                                })}
                              </div>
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
        })()
      )}
    </div>
  );
}
