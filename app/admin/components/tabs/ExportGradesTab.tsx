import {
  FileText,
  CalendarDays,
  Languages,
  BookOpen,
  Download,
  Building2,
  User,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { type SystemSetting, type DBStudent, type DBSubject } from "../types";
import SectionHeader from "../SectionHeader";
import { Button, SegmentedControl } from "../ui";
import { getClassroomName } from "@/app/lib/classroom";

interface ExportGradesTabProps {
  exportMode: "classroom" | "individual" | "subject";
  setExportMode: (mode: "classroom" | "individual" | "subject") => void;
  exportLanguage: "th" | "ms-rumi" | "ms-jawi";
  setExportLanguage: (lang: "th" | "ms-rumi" | "ms-jawi") => void;
  exportSettingId: number | string | null;
  setExportSettingId: (id: any) => void;
  exportClassroomId: string;
  setExportClassroomId: (id: string) => void;
  exportSubjectId: string;
  setExportSubjectId: (id: string) => void;
  eligibleExportSubjects: DBSubject[];
  exportSubjectClassrooms: {
    id: string;
    name: string;
    name_thai?: string | null;
    name_rumi?: string | null;
    name_jawi?: string | null;
    setting_id?: number | string | null;
  }[];
  exportSelectedSubjectClassroomIds: string[];
  setExportSelectedSubjectClassroomIds: React.Dispatch<React.SetStateAction<string[]>>;
  exportStudentId: string;
  setExportStudentId: (id: string) => void;
  includeActivitySubjects: boolean;
  setIncludeActivitySubjects: (include: boolean) => void;
  exportSumActivityScores: boolean;
  setExportSumActivityScores: (sum: boolean) => void;
  exportSubjectList: DBSubject[];
  exportSelectedSubjectIds: string[];
  setExportSelectedSubjectIds: React.Dispatch<React.SetStateAction<string[]>>;
  settingsList: SystemSetting[];
  classrooms: {
    id: string;
    name: string;
    name_thai?: string | null;
    name_rumi?: string | null;
    name_jawi?: string | null;
    setting_id?: number | string | null;
  }[];
  students: DBStudent[];
  moveExportSubjectUp: (index: number) => void;
  moveExportSubjectDown: (index: number) => void;
  onExport: () => void;
  exportType: "term" | "yearly";
  setExportType: (type: "term" | "yearly") => void;
  exportDataLoading: boolean;
}

export default function ExportGradesTab({
  exportMode,
  setExportMode,
  exportLanguage,
  setExportLanguage,
  exportSettingId,
  setExportSettingId,
  exportClassroomId,
  setExportClassroomId,
  exportSubjectId,
  setExportSubjectId,
  eligibleExportSubjects,
  exportSubjectClassrooms,
  exportSelectedSubjectClassroomIds,
  setExportSelectedSubjectClassroomIds,
  exportStudentId,
  setExportStudentId,
  includeActivitySubjects,
  setIncludeActivitySubjects,
  exportSumActivityScores,
  setExportSumActivityScores,
  exportSubjectList,
  exportSelectedSubjectIds,
  setExportSelectedSubjectIds,
  settingsList,
  classrooms,
  students,
  moveExportSubjectUp,
  moveExportSubjectDown,
  onExport,
  exportType,
  setExportType,
  exportDataLoading,
}: ExportGradesTabProps) {
  const selectedSetting = settingsList.find((s) => String(s.id) === String(exportSettingId));
  const selectedClassroom = classrooms.find((c) => c.id === exportClassroomId);
  const selectedSubject = eligibleExportSubjects.find((s) => s.id === exportSubjectId);
  const selectedStudent = students.find((s) => s.student_id === exportStudentId);
  const isExportDisabled =
    exportDataLoading ||
    (exportMode === "subject"
      ? !exportSubjectId || exportSelectedSubjectClassroomIds.length === 0
      : !exportClassroomId || exportSelectedSubjectIds.length === 0);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <SectionHeader
        icon="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
        color="indigo"
        title="ส่งออกไฟล์เกรด"
        subtitle="เลือกรูปแบบรายงาน ปีการศึกษา ชั้นเรียน และวิชาที่ต้องการส่งออก"
      />

      {exportDataLoading && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--accent)] text-sm font-semibold">
          <svg className="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          กำลังโหลดข้อมูลนักเรียน ชั้นเรียน และวิชา สำหรับปีการศึกษา/เทอมที่เลือก...
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`lg:col-span-7 surface-card p-5 space-y-5 transition-opacity ${exportDataLoading ? "opacity-50 pointer-events-none" : ""}`}>
          {/* Export Type Switcher */}
          <div>
            <div id="exportgradestab-group-1" className="lbl block mb-1.5">
              ประเภทการส่งออก (Export Type)
            </div>
            <SegmentedControl
              ariaLabel="ประเภทการส่งออก"
              value={exportType}
              onChange={setExportType}
              options={[
                { value: "term", label: "รายเทอม (แยกเทอม)", icon: <FileText className="w-4 h-4" /> },
                { value: "yearly", label: "เฉลี่ยรวมทั้งปีการศึกษา", icon: <CalendarDays className="w-4 h-4" /> },
              ]}
            />
          </div>

          {/* Export Mode Switcher */}
          <div>
            <div id="exportgradestab-group-2" className="lbl block mb-1.5">
              รูปแบบรายงาน (Report Mode)
            </div>
            <SegmentedControl
              ariaLabel="รูปแบบรายงาน"
              value={exportMode}
              onChange={setExportMode}
              options={[
                { value: "classroom", label: "สรุปคะแนนชั้นเรียน", icon: <Building2 className="w-4 h-4" /> },
                { value: "subject", label: "รายวิชา (แยกหน้าตามวิชา)", icon: <BookOpen className="w-4 h-4" /> },
                { value: "individual", label: "รายงานผลการเรียนรายบุคคล", icon: <User className="w-4 h-4" /> },
              ]}
            />
          </div>

          {/* Language Selector */}
          <div>
            <div id="exportgradestab-group-3" className="lbl block mb-1.5">
              ภาษาของรายงาน (Report Language)
            </div>
            <SegmentedControl
              ariaLabel="ภาษาของรายงาน"
              value={exportLanguage}
              onChange={setExportLanguage}
              options={[
                { value: "th", label: "ภาษาไทย", icon: <Languages className="w-3.5 h-3.5" /> },
                { value: "ms-rumi", label: "Melayu (Rumi)", icon: <Languages className="w-3.5 h-3.5" /> },
                { value: "ms-jawi", label: "Melayu (جاوي/Jawi)", icon: <BookOpen className="w-3.5 h-3.5" /> },
              ]}
            />
          </div>

        {/* Select Setting & Classroom */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="exportgradestab-field-1" className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
              ปีการศึกษา / เทอม <span className="text-status-danger">*</span>
            </label>
            <select id="exportgradestab-field-1"
              value={exportSettingId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                const found = settingsList.find((s) => String(s.id) === String(val));
                setExportSettingId(found ? found.id : (val || null));
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
            >
              {exportType === "yearly" ? (
                Array.from(new Map(settingsList.map((s) => [s.academic_year, s])).values()).map((s) => (
                  <option key={s.id} value={s.id}>
                    ปีการศึกษา {s.academic_year} (เฉลี่ยทั้งปี)
                  </option>
                ))
              ) : (
                settingsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    ปี {s.academic_year} เทอม {s.term}
                  </option>
                ))
              )}
            </select>
          </div>

          {exportMode === "subject" ? (
            <div>
              <label htmlFor="exportgradestab-field-subject" className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                รายวิชา <span className="text-status-danger">*</span>
              </label>
              <select
                id="exportgradestab-field-subject"
                value={exportSubjectId}
                onChange={(e) => setExportSubjectId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
              >
                {eligibleExportSubjects.length === 0 ? (
                  <option value="">-- ไม่พบรายวิชาที่มีการบันทึกคะแนน --</option>
                ) : (
                  <option value="">-- เลือกรายวิชา --</option>
                )}
                {eligibleExportSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{s.subject_type === "activity" ? " (กิจกรรม)" : ""}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                * แสดงเฉพาะรายวิชาที่มีนักเรียนและมีการเก็บคะแนนแล้ว
              </p>
            </div>
          ) : (
            <div>
              <label htmlFor="exportgradestab-field-x4" className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                ชั้นเรียน <span className="text-status-danger">*</span>
              </label>
              <select id="exportgradestab-field-x4"
                value={exportClassroomId}
                onChange={(e) => setExportClassroomId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
              >
                {classrooms.length === 0 ? (
                  <option value="">-- ไม่พบชั้นเรียนที่มีนักเรียนและบันทึกคะแนน --</option>
                ) : (
                  <option value="">-- เลือกชั้นเรียน --</option>
                )}
                {classrooms
                  .filter((c) => exportType === "yearly" || !exportSettingId || !c.setting_id || String(c.setting_id) === String(exportSettingId))
                  .map((c) => {
                    const prefix = exportLanguage === "ms-jawi" ? "كلس " : exportLanguage === "ms-rumi" ? "Kelas " : "ชั้น ";
                    const cName = getClassroomName(c, exportLanguage);
                    return (
                      <option key={c.id} value={c.id}>
                        {prefix}{cName}{cName !== c.name ? ` (${c.name})` : ""}
                      </option>
                    );
                  })}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                * แสดงเฉพาะชั้นเรียนที่มีนักเรียนและมีการเก็บคะแนนแล้ว
              </p>
            </div>
          )}
        </div>

        {/* Select Student for Individual Mode */}
        {exportMode === "individual" && (
          <div className="motion-backdrop-in">
            <label htmlFor="exportgradestab-field-x5" className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
              เลือกนักเรียน <span className="text-status-danger">*</span>
            </label>
            <select id="exportgradestab-field-x5"
              value={exportStudentId}
              onChange={(e) => setExportStudentId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
            >
              <option value="all">-- นักเรียนทุกคนในชั้น (พิมพ์แยกใบละคน) --</option>
              {students
                .filter((s) => s.classroom_id === exportClassroomId)
                .sort((a, b) => (a.student_number || 999) - (b.student_number || 999))
                .map((s) => (
                  <option key={s.id} value={s.student_id}>
                    {s.student_number ? `เลขที่ ${s.student_number}: ` : ""}
                    {s.name} ({s.student_id})
                  </option>
                ))}
            </select>
          </div>
        )}

        {/* Include Activity Toggle */}
        <div className="p-3.5 rounded-2xl border border-border bg-muted/40 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-foreground">รวมวิชากิจกรรมในรายงาน</div>
            <div className="text-xs text-subtle-foreground">
              แสดงวิชาประเภทกิจกรรม (เช่น ลูกเสือ, สแกรตช์) ในตารางส่งออก
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={includeActivitySubjects}
              onChange={(e) => setIncludeActivitySubjects(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>

        {/* Sum Activity Scores Toggle */}
        <div className={`p-3.5 rounded-2xl border border-border flex items-center justify-between transition-all ${includeActivitySubjects ? 'bg-muted/40' : 'bg-muted/10 opacity-60'}`}>
          <div>
            <div className="text-sm font-bold text-foreground">รวมคะแนนวิชากิจกรรมในผลรวม</div>
            <div className="text-xs text-subtle-foreground">
              บวกคะแนนของวิชากิจกรรมเข้ากับคะแนนรวม เปอร์เซ็นต์เฉลี่ย และผลการเรียนรวม
            </div>
          </div>
          <label className={`relative inline-flex items-center ${!includeActivitySubjects ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={exportSumActivityScores}
              disabled={!includeActivitySubjects}
              onChange={(e) => setExportSumActivityScores(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>

        <div className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 ${
          includeActivitySubjects && exportSumActivityScores
            ? "border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10"
            : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50"
        }`}>
          <div>
            <p className="text-xs font-bold text-muted-foreground">สถานะอันดับในไฟล์ Export</p>
            <p className={`mt-0.5 text-sm font-bold ${includeActivitySubjects && exportSumActivityScores ? "text-emerald-700 dark:text-emerald-300" : "text-slate-700 dark:text-slate-200"}`}>
              {includeActivitySubjects && exportSumActivityScores
                ? "รวมรายวิชากิจกรรมที่มีการเก็บคะแนนแล้ว"
                : "ยังไม่รวมรายวิชากิจกรรมที่มีการเก็บคะแนน"}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${includeActivitySubjects && exportSumActivityScores ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100"}`}>
            {includeActivitySubjects && exportSumActivityScores ? "รวมแล้ว" : "ยังไม่รวม"}
          </span>
        </div>

        {/* Subject Order Section (or Classrooms for Subject Mode) */}
        {exportMode === "subject" ? (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
              <div>
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                  เลือกชั้นเรียนที่ต้องการส่งออก (แยกหน้าตามชั้นเรียน)
                </div>
                <span className="text-xs text-muted-foreground">
                  * แสดงเฉพาะชั้นเรียนที่เรียนวิชานี้และมีการเก็บคะแนนแล้ว
                </span>
              </div>
              <span className="text-xs text-subtle-foreground font-semibold">
                เลือก {exportSelectedSubjectClassroomIds.length} / {exportSubjectClassrooms.length} ชั้นเรียน
              </span>
            </div>

            {exportSubjectClassrooms.length === 0 ? (
              <div className="p-6 text-center text-subtle-foreground text-xs font-semibold border border-dashed border-border rounded-2xl bg-card">
                {exportSubjectId ? "ไม่พบชั้นเรียนที่มีการเก็บคะแนนในรายวิชานี้" : "กรุณาเลือกรายวิชาด้านบน"}
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {exportSubjectClassrooms.map((cls) => {
                  const isChecked = exportSelectedSubjectClassroomIds.includes(cls.id);
                  const prefix = exportLanguage === "ms-jawi" ? "كلس " : exportLanguage === "ms-rumi" ? "Kelas " : "ชั้น ";
                  const cName = getClassroomName(cls, exportLanguage);
                  return (
                    <div
                      key={cls.id}
                      className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                        isChecked
                          ? "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/20 dark:bg-indigo-500/10"
                          : "border-border bg-card opacity-60"
                      }`}
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked)
                              setExportSelectedSubjectClassroomIds((prev) => [...prev, cls.id]);
                            else
                              setExportSelectedSubjectClassroomIds((prev) => prev.filter((id) => id !== cls.id));
                          }}
                          className="w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border"
                        />
                        <span className="font-bold text-foreground text-xs truncate">
                          {prefix}{cName}{cName !== cls.name ? ` (${cls.name})` : ""}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
              <div>
                <div id="exportgradestab-group-6" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                  จัดลำดับวิชาเรียน (อยู่หน้า ➔ อยู่หลัง)
                </div>
                <span className="text-xs text-muted-foreground">
                  * แสดงเฉพาะวิชาที่มีการเก็บคะแนนในชั้นเรียนนี้แล้ว
                </span>
              </div>
              <span className="text-xs text-subtle-foreground font-semibold">
                เลือก {exportSelectedSubjectIds.length} / {exportSubjectList.length} วิชา
              </span>
            </div>

            {exportSubjectList.length === 0 ? (
              <div className="p-6 text-center text-subtle-foreground text-xs font-semibold border border-dashed border-border rounded-2xl bg-card">
                {exportClassroomId ? "ไม่พบวิชาเรียนที่มีการเก็บคะแนนในชั้นเรียนนี้" : "กรุณาเลือกชั้นเรียนด้านบน"}
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {exportSubjectList.map((subj, index) => {
                  const isChecked = exportSelectedSubjectIds.includes(subj.id);
                  return (
                    <div
                      key={subj.id}
                      className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                        isChecked
                          ? "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/20 dark:bg-indigo-500/10"
                          : "border-border bg-card opacity-60"
                      }`}
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked)
                              setExportSelectedSubjectIds((prev) => [...prev, subj.id]);
                            else
                              setExportSelectedSubjectIds((prev) => prev.filter((id) => id !== subj.id));
                          }}
                          className="w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border"
                        />
                        <span className="font-bold text-foreground text-xs truncate">{subj.name}</span>
                        {subj.subject_type === "activity" ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-[var(--ink-muted)] font-semibold shrink-0">
                            กิจกรรม
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-[var(--ink-muted)] font-semibold shrink-0">
                            วิชาหลัก ({subj.credit_hours} นก.)
                          </span>
                        )}
                      </label>

                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveExportSubjectUp(index)}
                          aria-label={`ย้าย ${subj.name} ขึ้น`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-30 cursor-pointer transition-colors"
                          title="ย้ายขึ้น (ให้อยู่หน้า)"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === exportSubjectList.length - 1}
                          onClick={() => moveExportSubjectDown(index)}
                          aria-label={`ย้าย ${subj.name} ลง`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-30 cursor-pointer transition-colors"
                          title="ย้ายลง (ให้อยู่หลัง)"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </div>

        {/* Right: Summary Box */}
        <aside className="lg:col-span-5 surface-card p-5 space-y-4 lg:sticky lg:top-[5.25rem]">
          <div className="pb-3 border-b border-[var(--border-hairline)]">
            <div className="lbl">ตรวจสอบข้อมูล</div>
            <h3 className="text-base font-bold text-[var(--ink)] mt-0.5">
              สรุปก่อนส่งออก
            </h3>
          </div>

          <dl className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
              <dt className="text-[var(--ink-muted)]">ประเภท</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {exportType === "yearly" ? "เฉลี่ยรวมทั้งปีการศึกษา" : "รายเทอม (แยกเทอม)"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
              <dt className="text-[var(--ink-muted)]">รูปแบบรายงาน</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {exportMode === "classroom" ? "สรุปคะแนนชั้นเรียน" : exportMode === "subject" ? "รายวิชา (แยกหน้าตามวิชา)" : "รายงานผลการเรียนรายบุคคล"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
              <dt className="text-[var(--ink-muted)]">ภาษา</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {exportLanguage === "th"
                  ? "ภาษาไทย"
                  : exportLanguage === "ms-rumi"
                  ? "Melayu (Rumi)"
                  : "Melayu (جاوي/Jawi)"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
              <dt className="text-[var(--ink-muted)]">ปีการศึกษา / เทอม</dt>
              <dd className="font-semibold text-[var(--ink)] tabular-nums">
                {selectedSetting
                  ? exportType === "yearly"
                    ? `ปีการศึกษา ${selectedSetting.academic_year}`
                    : `ปี ${selectedSetting.academic_year} เทอม ${selectedSetting.term}`
                  : "—"}
              </dd>
            </div>
            {exportMode === "subject" ? (
              <>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
                  <dt className="text-[var(--ink-muted)]">รายวิชา</dt>
                  <dd className="font-semibold text-[var(--ink)] truncate max-w-[200px]">
                    {selectedSubject ? selectedSubject.name : "ยังไม่เลือก"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
                  <dt className="text-[var(--ink-muted)]">จำนวนชั้นเรียนที่เลือก</dt>
                  <dd className="font-semibold text-[var(--ink)] tabular-nums">
                    {exportSelectedSubjectClassroomIds.length} / {exportSubjectClassrooms.length} ชั้นเรียน
                  </dd>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
                  <dt className="text-[var(--ink-muted)]">ชั้นเรียน</dt>
                  <dd className="font-semibold text-[var(--ink)]">
                    {selectedClassroom
                      ? getClassroomName(selectedClassroom, exportLanguage)
                      : "ยังไม่เลือก"}
                  </dd>
                </div>
                {exportMode === "individual" && (
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
                    <dt className="text-[var(--ink-muted)]">นักเรียน</dt>
                    <dd className="font-semibold text-[var(--ink)] truncate max-w-[200px]">
                      {exportStudentId === "all"
                        ? "ทุกคนในชั้น (แยกใบ)"
                        : selectedStudent?.name || exportStudentId}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)]">
                  <dt className="text-[var(--ink-muted)]">จำนวนวิชาที่เลือก</dt>
                  <dd className="font-semibold text-[var(--ink)] tabular-nums">
                    {exportSelectedSubjectIds.length} / {exportSubjectList.length} วิชา
                  </dd>
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-3 py-1.5">
              <dt className="text-[var(--ink-muted)]">วิชากิจกรรม / อันดับ</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {includeActivitySubjects
                  ? exportSumActivityScores
                    ? "แสดง + รวมในอันดับ"
                    : "แสดง (ไม่รวมในอันดับ)"
                  : "ไม่แสดง"}
              </dd>
            </div>
          </dl>

          <Button
            variant="primary"
            fullWidth
            icon={<Download className="w-4 h-4" />}
            onClick={onExport}
            disabled={isExportDisabled}
          >
            {exportDataLoading ? "กำลังเตรียมข้อมูล..." : "ส่งออกคะแนน / พิมพ์รายงาน"}
          </Button>
        </aside>
      </div>
    </div>
  );
}
