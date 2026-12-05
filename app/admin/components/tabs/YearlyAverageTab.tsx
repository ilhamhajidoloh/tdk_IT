import { useState, useEffect, useMemo } from "react";
import { type SystemSetting, type RankingRow, type DBSubject, type DBGrade } from "../types";
import SectionHeader from "../SectionHeader";
import RankingGrid from "../RankingGrid";
import PaginationBar, { usePagination } from "../PaginationBar";
import { gradeInfo } from "./StudentScoresTab";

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

  const scoresPagination = usePagination(classroomStudents, 5);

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
  const studentSubjectsAll = selectedStudent
    ? displaySubjects
        .filter((su) => !selectedStudent.classroom_id || !su.classroom_ids || su.classroom_ids.length === 0 || su.classroom_ids.includes(selectedStudent.classroom_id))
        .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th"))
    : [];
  const studentSubjectsGraded = selectedStudent
    ? studentSubjectsAll.filter((su) => findGrade(selectedStudent.student_id, su.name))
    : [];
  const studentSubjects = studentSubjectsGraded.length > 0 ? studentSubjectsGraded : studentSubjectsAll;
  return (
    <div className="p-8 animate-fade-in-up">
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
              className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white px-4 py-2 rounded-xl font-semibold shadow-md transition-all flex items-center gap-2 border-0 cursor-pointer text-sm"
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
            className="bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 disabled:bg-muted disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl font-medium shadow-md transition-all flex items-center gap-2 border-0 cursor-pointer text-sm"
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
                        ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white border-purple-600 shadow-lg shadow-purple-200/50"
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
            (a, b) => a.classroom_rank - b.classroom_rank || b.percentage - a.percentage
          );
          const schoolSorted = [...filtered].sort(
            (a, b) => a.school_rank - b.school_rank || b.percentage - a.percentage
          );

          return (
            <div>
              {/* Inner Sub-Tabs */}
              <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-border pb-4">
                <button
                  onClick={() => setInnerTab("rankings")}
                  className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all border cursor-pointer ${
                    innerTab === "rankings"
                      ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white border-purple-600 shadow-md"
                      : "bg-card text-muted-foreground border-border hover:border-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20"
                  }`}
                >
                  จัดอันดับเฉลี่ยทั้งปี
                </button>
                <button
                  onClick={() => setInnerTab("scores")}
                  className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all border cursor-pointer ${
                    innerTab === "scores"
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-md"
                      : "bg-card text-muted-foreground border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20"
                  }`}
                >
                  ดูคะแนนเฉลี่ยทั้งปี
                </button>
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
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        yearlyAvgClassroomFilter === "all"
                          ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white border-purple-600 shadow-md"
                          : "bg-card text-muted-foreground border-border hover:border-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20"
                      }`}
                    >
                      ทั้งหมด
                    </button>
                    {Array.from(classroomMap.values()).map((c) => (
                      <button
                        key={c.name}
                        onClick={() => setYearlyAvgClassroomFilter(c.name)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          yearlyAvgClassroomFilter === c.name
                            ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white border-purple-600 shadow-md"
                            : "bg-card text-muted-foreground border-border hover:border-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20"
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
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-subtle-foreground uppercase tracking-wider">มุมมอง:</span>
                      <button
                        onClick={() => setScoresViewMode("classroom")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          scoresViewMode === "classroom"
                            ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-md"
                            : "bg-card text-muted-foreground border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20"
                        }`}
                      >
                        รายห้องเรียน
                      </button>
                      <button
                        onClick={() => setScoresViewMode("individual")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                          scoresViewMode === "individual"
                            ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-md"
                            : "bg-card text-muted-foreground border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20"
                        }`}
                      >
                        รายบุคคล
                      </button>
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
                          <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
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
                          <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Classroom Picker */}
                  <div className="mb-6 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-subtle-foreground uppercase tracking-wider">ห้องเรียน:</span>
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
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                            scoresClassroomId === c.id
                              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-md"
                              : "bg-card text-muted-foreground border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20"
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
                      <>
                        <div className="hidden card-modern overflow-hidden md:block">
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-muted text-muted-foreground text-xs">
                                <tr>
                                  <th className="px-3 py-2.5 text-center font-bold w-10">#</th>
                                  <th className="px-3 py-2.5 font-bold min-w-[160px]">ชื่อ-สกุล</th>
                                  {classroomSubjects.map((su) => (
                                    <th key={su.id} className="px-3 py-2.5 text-center font-bold min-w-[90px] whitespace-nowrap">
                                      <div>{su.name}</div>
                                      {(su.name_rumi || su.name_jawi) && (
                                        <div className="text-[10px] font-medium text-subtle-foreground">
                                          {[su.name_rumi, su.name_jawi].filter(Boolean).join(" · ")}
                                        </div>
                                      )}
                                    </th>
                                  ))}
                                  <th className="px-3 py-2.5 text-center font-bold min-w-[90px]">รวม (2 เทอม)</th>
                                  <th className="px-3 py-2.5 text-center font-bold w-20">เฉลี่ย %</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {scoresPagination.paginatedItems.map((s, idx) => {
                                  const rowNum =
                                    scoresPagination.perPage === 0
                                      ? idx + 1
                                      : (scoresPagination.currentPage - 1) * scoresPagination.perPage + idx + 1;
                                  let totalScore = 0;
                                  let totalMax = 0;
                                  classroomSubjects.forEach((su) => {
                                    if (su.subject_type === "activity" && !includeActivityInSum) return;
                                    const g = findGrade(s.student_id, su.name);
                                    totalScore += (g?.midterm_score ?? 0) + (g?.final_score ?? 0);
                                    totalMax += (Number(su.midterm_max_score) || 100) + (Number(su.final_max_score) || 100);
                                  });
                                  const pct = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;
                                  const info = gradeInfo(pct);
                                  return (
                                    <tr key={s.student_id} className="hover:bg-muted transition-colors">
                                      <td className="px-3 py-2.5 text-center text-muted-foreground text-xs">{rowNum}</td>
                                      <td className="px-3 py-2.5">
                                        <div className="font-semibold text-foreground text-xs">{s.student_name}</div>
                                        <div className="text-[10px] text-subtle-foreground">{s.student_id}</div>
                                      </td>
                                      {classroomSubjects.map((su) => {
                                        const g = findGrade(s.student_id, su.name);
                                        const mMax = Number(su.midterm_max_score) || 100;
                                        const fMax = Number(su.final_max_score) || 100;
                                        if (!g) {
                                          return (
                                            <td key={su.id} className="px-3 py-2.5 text-center text-xs text-subtle-foreground">—</td>
                                          );
                                        }
                                        const sum = (g.midterm_score ?? 0) + (g.final_score ?? 0);
                                        const cellPct = mMax + fMax > 0 ? (sum / (mMax + fMax)) * 100 : 0;
                                        return (
                                          <td
                                            key={su.id}
                                            className={`px-3 py-2.5 text-center text-xs font-semibold ${cellPct >= 50 ? "text-foreground" : "text-rose-600 dark:text-rose-400"}`}
                                          >
                                            {sum}/{mMax + fMax}
                                          </td>
                                        );
                                      })}
                                      <td className="px-3 py-2.5 text-center text-xs font-bold text-foreground">
                                        {totalScore}/{totalMax}
                                      </td>
                                      <td className="px-3 py-2.5 text-center">
                                        <span className={`inline-block px-2 py-0.5 rounded-lg text-xs font-bold border ${info.badge}`}>
                                          {pct.toFixed(1)}%
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="space-y-3 md:hidden">
                          {scoresPagination.paginatedItems.map((student, index) => {
                            const rowNum =
                              scoresPagination.perPage === 0
                                ? index + 1
                                : (scoresPagination.currentPage - 1) * scoresPagination.perPage + index + 1;
                            let totalScore = 0;
                            let totalMax = 0;
                            const subjectScores = classroomSubjects.map((subject) => {
                              const grade = findGrade(student.student_id, subject.name);
                              const max = (Number(subject.midterm_max_score) || 100) + (Number(subject.final_max_score) || 100);
                              const score = grade ? (grade.midterm_score ?? 0) + (grade.final_score ?? 0) : null;
                              if (subject.subject_type !== "activity" || includeActivityInSum) {
                                totalScore += score ?? 0;
                                totalMax += max;
                              }
                              return { subject, score, max };
                            });
                            const percent = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;
                            return (
                              <article key={student.student_id} className="card-modern space-y-3 p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="truncate font-bold text-foreground">{student.student_name}</div>
                                    <div className="text-xs text-muted-foreground">{student.student_id}</div>
                                  </div>
                                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">{rowNum}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 border-y border-border py-3 text-center">
                                  <div>
                                    <div className="text-xs text-muted-foreground">รวม (2 เทอม)</div>
                                    <div className="font-bold text-foreground">{totalScore}/{totalMax}</div>
                                  </div>
                                  <div>
                                    <div className="text-xs text-muted-foreground">เฉลี่ย</div>
                                    <span className={`inline-block rounded-lg border px-2 py-0.5 text-xs font-bold ${gradeInfo(percent).badge}`}>
                                      {percent.toFixed(1)}%
                                    </span>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  {subjectScores.map(({ subject, score, max }) => (
                                    <div key={subject.id} className="flex items-center justify-between gap-3 text-xs">
                                      <div className="min-w-0">
                                        <div className="truncate text-muted-foreground">{subject.name}</div>
                                        {(subject.name_rumi || subject.name_jawi) && (
                                          <div className="truncate text-[10px] text-subtle-foreground">
                                            {[subject.name_rumi, subject.name_jawi].filter(Boolean).join(" / ")}
                                          </div>
                                        )}
                                      </div>
                                      <span className={score !== null && score / max < 0.5 ? "shrink-0 font-bold text-rose-600 dark:text-rose-400" : "shrink-0 font-bold text-foreground"}>
                                        {score === null ? "—" : `${score}/${max}`}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </article>
                            );
                          })}
                        </div>

                        <div className="mt-4">
                          <PaginationBar
                            totalItems={scoresPagination.totalItems}
                            currentPage={scoresPagination.currentPage}
                            totalPages={scoresPagination.totalPages}
                            perPage={scoresPagination.perPage}
                            onPageChange={scoresPagination.setCurrentPage}
                            onPerPageChange={scoresPagination.setPerPage}
                            unitLabel="คน"
                          />
                        </div>
                      </>
                    )
                  ) : (
                    <div>
                      <div className="mb-6 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-subtle-foreground uppercase tracking-wider">นักเรียน:</span>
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
                      ) : studentSubjects.length === 0 ? (
                        <div className="text-center py-12 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border font-semibold">
                          ไม่มีรายวิชาสำหรับนักเรียนคนนี้
                        </div>
                      ) : (
                        (() => {
                          let totalScore = 0;
                          let totalMax = 0;
                          const rows = studentSubjects.map((su) => {
                            const g = findGrade(selectedStudent.student_id, su.name);
                            const mMax = Number(su.midterm_max_score) || 100;
                            const fMax = Number(su.final_max_score) || 100;
                            const mid = g?.midterm_score ?? 0;
                            const fin = g?.final_score ?? 0;
                            const sum = mid + fin;
                            const max = mMax + fMax;
                            const pct = max > 0 ? (sum / max) * 100 : 0;
                            if (su.subject_type !== "activity" || includeActivityInSum) {
                              totalScore += sum;
                              totalMax += max;
                            }
                            return { su, mid, fin, sum, max, pct, mMax, fMax };
                          });
                          const overallPct = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;

                          return (
                            <div className="space-y-5">
                              <div className="card-modern px-6 py-5 flex items-center justify-between gap-5 relative overflow-hidden">
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
                                <div className="flex items-center gap-5">
                                  <div className={`text-3xl font-extrabold ${gradeInfo(overallPct).color}`}>{overallPct.toFixed(1)}%</div>
                                  <div>
                                    <div className="font-bold text-foreground">{selectedStudent.student_name}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {selectedStudent.student_id} · {totalScore}/{totalMax} คะแนนรวม (2 เทอม)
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
                                    {rows.map(({ su, mid, fin, sum, max, pct, mMax, fMax }) => {
                                      const info = gradeInfo(pct);
                                      return (
                                        <tr key={su.id} className="hover:bg-muted transition-colors">
                                          <td className="px-4 py-2.5">
                                            <div className="font-semibold text-foreground text-xs">{su.name}</div>
                                            {(su.name_rumi || su.name_jawi) && (
                                              <div className="text-[10px] text-muted-foreground font-medium">
                                                {[su.name_rumi, su.name_jawi].filter(Boolean).join(" · ")}
                                              </div>
                                            )}
                                            {su.subject_type === "activity" && (
                                              <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                                                กิจกรรม
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-4 py-2 text-center text-xs">{mid}/{mMax}</td>
                                          <td className="px-4 py-2 text-center text-xs">{fin}/{fMax}</td>
                                          <td className="px-4 py-2.5 text-center text-xs font-bold">{sum}/{max}</td>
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
                                {rows.map(({ su, mid, fin, sum, max, pct, mMax, fMax }) => {
                                  const info = gradeInfo(pct);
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
                                          <div className="mt-1 font-bold text-foreground">{sum}/{max}</div>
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
