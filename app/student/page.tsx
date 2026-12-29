"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/useAuth";
import ChatWidget from "../components/ChatWidget";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation";
import { NAV_TABS,
  type DBStudent,
  type DBGrade,
  type DBClassroom,
  type DBSubject,
  type SchedulePeriod,
  type ScheduleEntry,
  type Tab,
  type CombinedActivityResult,
  type EvaluationTopic,
  type EvaluationSummaryRow,
  ALL_DAYS,
  PENDING_STYLE,
} from "./components/types";
import { assessScore, combineTerms, gradePoint, studentSubjects, summarizeScores, truncatePercent } from "../lib/studentScore";
import { isEvaluationTermOpen } from "../lib/evaluation";
import { getClassroomName, formatClassroomOption } from "../lib/classroom";
import { resolveTeacherColor } from "../lib/teacherColor";
import { escapeHtml } from "../lib/escapeHtml";
import { openPrintWindow } from "./components/openPrintWindow";
import LoadingScreen from "./components/LoadingScreen";
import LoadError from "./components/LoadError";
import Header from "./components/Header";
import TabNav from "./components/TabNav";
import OverviewTab from "./components/tabs/OverviewTab";
import NowNext from "./components/NowNext";
import { createRequestCache } from "../lib/requestCache";
import { confirmLogout } from "./components/confirmLogout";
import GradesTab from "./components/tabs/GradesTab";
import YearlyAverageTab from "./components/tabs/YearlyAverageTab";
import ScheduleTab from "./components/tabs/ScheduleTab";
import EvaluationTab from "./components/tabs/EvaluationTab";
import NewsTab from "./components/tabs/NewsTab";
import CalendarTimeline from "../components/CalendarTimeline";

type TermSetting = {
  id: number;
  term: string | number;
  academic_year: string | number;
  end_date?: string;
  is_active?: boolean;
};

// During the first part of a new term, students should keep seeing the
// completed previous term. Switch to the current term only in its final month.
function getDefaultStudentTerm<T extends TermSetting>(settings: T[]): T | undefined {
  const current = settings.find(setting => setting.is_active) || settings[0];
  if (!current?.end_date) return current;

  const termEnd = new Date(`${current.end_date}T23:59:59`);
  if (Number.isNaN(termEnd.getTime())) return current;

  const currentTermStartsToDisplay = new Date(termEnd);
  currentTermStartsToDisplay.setMonth(currentTermStartsToDisplay.getMonth() - 1);
  if (new Date() >= currentTermStartsToDisplay) return current;

  const compareTermOrder = (left: T, right: T) => {
    const yearDifference = Number(left.academic_year) - Number(right.academic_year);
    if (yearDifference !== 0) return yearDifference;
    return Number(left.term) - Number(right.term);
  };

  // Find the immediately preceding term even when it belongs to the previous
  // academic year (for example, 1/2570 should show 2/2569 first).
  const previousTerm = settings
    .filter(setting => setting.id !== current.id && compareTermOrder(setting, current) < 0)
    .sort((left, right) => compareTermOrder(right, left))[0];

  return previousTerm || current;
}

// Throws on network, timeout and HTTP failures so they never read as "no data".
async function getList<T = any>(url: string, token?: string): Promise<T[]> {
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error(`${url}: unexpected response`);
  return data;
}

export default function StudentPortal() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [currentStudent, setCurrentStudent] = useState<DBStudent | null>(null);
  const [studentGrades, setStudentGrades] = useState<DBGrade[]>([]);
  const [classrooms, setClassrooms] = useState<DBClassroom[]>([]);
  const [subjectsList, setSubjectsList] = useState<DBSubject[]>([]);
  const [settingsList, setSettingsList] = useState<any[]>([]);
  const [activeSettingId, setActiveSettingId] = useState<number | null>(null);
  const [scheduleDaysConfig, setScheduleDaysConfig] = useState<number[]>([1, 2, 3, 4, 5]);
  const [schedulePeriods, setSchedulePeriods] = useState<SchedulePeriod[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [midtermMax, setMidtermMax] = useState(50);
  const [finalMax, setFinalMax] = useState(50);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);
  const [gradesView, setGradesView] = useState<"term" | "year">("term");
  const [evalTopics, setEvalTopics] = useState<EvaluationTopic[]>([]);
  const [evalSummary, setEvalSummary] = useState<EvaluationSummaryRow[]>([]);
  // The evaluation tab keeps its own term so it never moves the other tabs.
  const [evalSettingId, setEvalSettingId] = useState<number | null>(null);
  const [evalResult, setEvalResult] = useState<{ settingId: number; failed: boolean } | null>(null);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [gradesError, setGradesError] = useState(false);
  const [scheduleError, setScheduleError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const loadedKey = useRef<string | null>(null);
  // Lives with this page, so signing out drops everything that was fetched.
  const [cached] = useState(() => createRequestCache(5 * 60_000));
  // What is already on screen; only something new needs the loading spinner.
  const shownGrades = useRef<string | null>(null);
  const shownSchedule = useRef<string | null>(null);
  const shownRanking = useRef<number | null>(null);
  // News stays mounted once opened; the stamp remounts it when it gets old.
  const [newsStamp, setNewsStamp] = useState(0);

  useEffect(() => {
    if (activeTab === "news") setNewsStamp(stamp => (Date.now() - stamp > 5 * 60_000 ? Date.now() : stamp));
  }, [activeTab]);
  const [myRanking, setMyRanking] = useState<{ school_rank: number | null; school_total: number; classroom_rank: number | null; classroom_total: number; pending_count: number } | null>(null);
  // Classroom, roll number and homeroom teachers are per term, so the term on screen needs its own lookup.
  const [termRecord, setTermRecord] = useState<{ settingId: number; classroom: DBClassroom | null; studentNumber: number | null } | null>(null);
  // The yearly view needs the classroom the student was in during each term of the year.
  const [yearClassroomIds, setYearClassroomIds] = useState<Record<number, string>>({});
  const router = useRouter();
  const { user, loading, logout, token, update } = useAuth();
  // Grade reports may intentionally default to the previous term, but the
  // student's timetable must always come from the term that is in progress.
  const currentScheduleSetting = settingsList.find(setting => setting.is_active) || settingsList[0];
  const currentScheduleSettingId = currentScheduleSetting?.id ?? activeSettingId;
  const currentScheduleDays = Array.isArray(currentScheduleSetting?.schedule_days)
    ? currentScheduleSetting.schedule_days
    : scheduleDaysConfig;
  const scheduleActiveDays = ALL_DAYS.filter(day => currentScheduleDays.includes(day.value));

  useEffect(() => { setIsClient(true); }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("tab") !== "grades") return;
    setActiveTab("grades");
    url.searchParams.delete("tab");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const handleGradesReleased = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "grades");
    window.location.replace(url.toString());
  };

  // จัดการผลลัพธ์จากการเชื่อมต่อบัญชี
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linked = params.get("linked");
    const linkError = params.get("linkError");

    if (linked) {
      window.history.replaceState({}, "", "/student");
      update().then(() => {
        Swal.fire({
          icon: "success",
          title: "สำเร็จ!",
          text: `เชื่อมต่ออีเมลสำเร็จ: ${linked}`,
          timer: 1500
        }).then(() => {
          window.location.reload();
        });
      });
    } else if (linkError) {
      window.history.replaceState({}, "", "/student");
      Swal.fire("ข้อผิดพลาด", linkError, "error");
    }
  }, [update]);

  useEffect(() => {
    if (loading) return;
    if (!user || user.role !== "student" || !user.student_id) {
      // A failed session check while offline is not a logout.
      if (!user && loadedKey.current && !navigator.onLine) return;
      router.push("/login");
      return;
    }
    if (!token) return;

    // The session object is replaced whenever the app regains focus; only load
    // again for another student or an explicit retry.
    const key = `${user.student_id}:${reloadKey}`;
    if (loadedKey.current === key) return;

    let cancelled = false;
    const loadInitialData = async () => {
      setInitialDataLoading(true);
      setInitialError(null);
      try {
        const list = await getList("/api/public/settings?all=true");
        const initialSetting = getDefaultStudentTerm(list);
        const currentTermSetting = list.find((setting: TermSetting) => setting.is_active) || list[0];
        if (!initialSetting || !currentTermSetting) {
          if (!cancelled) setInitialError("โรงเรียนยังไม่ได้ตั้งค่าภาคเรียน กรุณาติดต่อฝ่ายทะเบียน");
          return;
        }
        // The grade tab can initially show a previous term, but a student's
        // classroom must always be resolved for the current timetable term.
        const students = await getList<DBStudent>(`/api/students?settingId=${currentTermSetting.id}`, token);
        const student = students.find(item => item.student_id === user.student_id);
        if (cancelled) return;
        if (!student) {
          setInitialError("ไม่พบข้อมูลนักเรียนของบัญชีนี้ กรุณาติดต่อฝ่ายทะเบียน");
          return;
        }
        // A student in the final classroom of the year, or already graduated, has no
        // later academic year to pick. A failed lookup simply leaves every term visible.
        const currentRooms = student.classroom_id
          ? await getList<DBClassroom>(`/api/public/classrooms?settingId=${currentTermSetting.id}`).catch(() => [])
          : [];
        const inFinalClassroom = currentRooms.some(room => room.id === student.classroom_id && room.is_graduating === true);
        if (cancelled) return;
        const lastYear = student.status === "graduated"
          ? Number(student.graduation_year)
          : inFinalClassroom ? Number(currentTermSetting.academic_year) : NaN;
        const termOptions = Number.isFinite(lastYear)
          ? list.filter((setting: TermSetting) => Number(setting.academic_year) <= lastYear)
          : list;
        const shownSetting = termOptions.some((setting: TermSetting) => setting.id === initialSetting.id)
          ? initialSetting
          : termOptions[0] ?? initialSetting;
        setSettingsList(termOptions.length > 0 ? termOptions : list);
        setActiveSettingId(shownSetting.id);
        setMidtermMax(shownSetting.midterm_max_score ?? 50);
        setFinalMax(shownSetting.final_max_score ?? 50);
        if (Array.isArray(shownSetting.schedule_days)) setScheduleDaysConfig(shownSetting.schedule_days);
        setCurrentStudent(student);
        loadedKey.current = key;
      } catch (error) {
        console.error(error);
        if (!cancelled) setInitialError("ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
      } finally {
        if (!cancelled) setInitialDataLoading(false);
      }
    };
    void loadInitialData();
    return () => { cancelled = true; };
  }, [loading, user?.role, user?.student_id, token, router, reloadKey]);

  // Close the non-dismissible login dialog once the student's initial data is ready.
  useEffect(() => {
    if (!initialDataLoading) Swal.close();
  }, [initialDataLoading]);

  useEffect(() => {
    if (!token || !user?.student_id || !activeSettingId || initialDataLoading) return;
    let cancelled = false;
    const cachedList = <T,>(url: string, authToken?: string) =>
      cached(`${user.student_id}:${reloadKey}:${url}`, () => getList<T>(url, authToken));
    const needsGrades = ["overview", "grades", "schedule"].includes(activeTab);
    const needsSchedule = ["overview", "schedule"].includes(activeTab) && !!currentScheduleSettingId;
    const loadGrades = async () => {
      // Class names are cosmetic, so their failure does not block scores.
      const classroomsRequest = cachedList<DBClassroom>("/api/public/classrooms")
        .then(data => { if (!cancelled) setClassrooms(data); })
        .catch(console.error);
      const activeYear = settingsList.find(setting => setting.id === activeSettingId)?.academic_year;
      const yearIds: number[] = settingsList.filter(setting => setting.academic_year === activeYear).map(setting => setting.id);
      const yearRequest = Promise.all(yearIds.map(async id => {
        const rows = await cachedList<DBStudent>(`/api/students?settingId=${id}`, token);
        return [id, rows.find(student => student.student_id === user.student_id)?.classroom_id ?? ""] as const;
      }));
      const [grades, subjects, students, termClassrooms, yearEntries] = await Promise.all([
        cachedList<DBGrade>(`/api/grades?studentId=${user.student_id}`, token),
        cachedList<DBSubject>("/api/subjects", token),
        cachedList<DBStudent>(`/api/students?settingId=${activeSettingId}`, token),
        cachedList<DBClassroom>(`/api/public/classrooms?settingId=${activeSettingId}`),
        yearRequest,
        classroomsRequest,
      ]);
      if (cancelled) return;
      const me = students.find(student => student.student_id === user.student_id);
      setStudentGrades(grades);
      setSubjectsList(subjects);
      setYearClassroomIds(Object.fromEntries(yearEntries));
      setTermRecord({
        settingId: activeSettingId,
        classroom: termClassrooms.find(c => c.id === me?.classroom_id) ?? null,
        studentNumber: me?.student_number ?? null,
      });
    };
    const loadSchedule = async () => {
      const [periods, entries] = await Promise.all([
        cachedList<SchedulePeriod>(`/api/schedule-periods?settingId=${currentScheduleSettingId}`, token),
        cachedList<ScheduleEntry>(`/api/schedules?settingId=${currentScheduleSettingId}`, token),
      ]);
      if (cancelled) return;
      setSchedulePeriods(periods);
      setScheduleEntries(entries);
    };
    const gradesKey = `${reloadKey}:${activeSettingId}`;
    const scheduleKey = `${reloadKey}:${currentScheduleSettingId}`;
    const loadActiveTab = async () => {
      setTabLoading(
        (needsGrades && shownGrades.current !== gradesKey) ||
        (needsSchedule && shownSchedule.current !== scheduleKey),
      );
      setGradesError(false);
      setScheduleError(false);
      await Promise.all([
        needsGrades && loadGrades().then(() => { if (!cancelled) shownGrades.current = gradesKey; }).catch(error => { console.error(error); if (!cancelled) setGradesError(true); }),
        needsSchedule && loadSchedule().then(() => { if (!cancelled) shownSchedule.current = scheduleKey; }).catch(error => { console.error(error); if (!cancelled) setScheduleError(true); }),
      ]);
      if (!cancelled) setTabLoading(false);
    };
    void loadActiveTab();
    return () => { cancelled = true; };
  }, [activeSettingId, activeTab, currentScheduleSettingId, initialDataLoading, token, user?.student_id, reloadKey]);

  const defaultEvalYear = getDefaultStudentTerm(settingsList as TermSetting[])?.academic_year;
  const evalSetting =
    settingsList.find(setting => setting.id === evalSettingId) ||
    settingsList.find(setting => String(setting.academic_year) === String(defaultEvalYear) && String(setting.term) === "2") ||
    settingsList.find(setting => String(setting.term) === "2") ||
    settingsList.find(setting => setting.is_active) || settingsList[0];
  const evalId: number | undefined = evalSetting?.id;
  const evalOpen = isEvaluationTermOpen(evalSetting?.term);

  useEffect(() => {
    if (!token || !evalId || !evalOpen || activeTab !== "evaluation") return;
    let cancelled = false;
    const cachedList = <T,>(url: string) => cached(`${reloadKey}:${url}`, () => getList<T>(url, token));
    Promise.all([
      cachedList<EvaluationTopic>("/api/evaluations/topics"),
      cachedList<EvaluationSummaryRow>(`/api/evaluations/summary?settingId=${evalId}`),
    ])
      .then(([topics, summary]) => {
        if (cancelled) return;
        setEvalTopics(topics);
        setEvalSummary(summary);
        setEvalResult({ settingId: evalId, failed: false });
      })
      .catch(error => {
        console.error(error);
        if (!cancelled) setEvalResult({ settingId: evalId, failed: true });
      });
    return () => { cancelled = true; };
  }, [token, evalId, evalOpen, activeTab, reloadKey]);

  useEffect(() => {
    if (!token || !activeSettingId || activeTab !== "grades") return;
    const setting = settingsList.find(s => s.id === activeSettingId);
    if (setting?.is_ranking_released !== true) {
      setMyRanking(null);
      return;
    }
    if (shownRanking.current !== activeSettingId) setMyRanking(null);
    const url = `/api/grades/rankings?settingId=${activeSettingId}&includeActivityScores=true`;
    cached(`${reloadKey}:${url}`, () => getList<NonNullable<typeof myRanking>>(url, token))
      .then(rows => { shownRanking.current = activeSettingId; setMyRanking(rows[0] ?? null); })
      .catch(() => setMyRanking(null));
  }, [token, activeSettingId, settingsList, activeTab, reloadKey]);

  const activeSetting = settingsList.find(s => s.id === activeSettingId);
  const activeTermStr = activeSetting ? `${activeSetting.term}/${activeSetting.academic_year}` : "";
  const termGrades = studentGrades.filter(g =>
    g.term === activeTermStr &&
    subjectsList.some(s => s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() && s.setting_id === activeSettingId)
  );
  const termSubjects = subjectsList.filter(s => s.setting_id === activeSettingId);
  const myClassroomId = termRecord?.settingId === activeSettingId ? termRecord?.classroom?.id : undefined;
  const scoreRows = studentSubjects(termSubjects, termGrades, myClassroomId);
  const scoreDefaults = { midterm: midtermMax, final: finalMax };
  // The same totals the ranking uses, for the screen, the printed report and Excel.
  const scoreSummary = summarizeScores(termGrades.length > 0 ? scoreRows : [], scoreDefaults);
  const filteredGrades: DBGrade[] = termGrades.length === 0 ? [] : [
    ...termGrades,
    ...scoreRows
      .filter(row => !row.grade && assessScore(undefined, row.subject, scoreDefaults).status === "pending")
      .map(row => ({
        id: `missing-${row.subject.id}`,
        student_id: currentStudent?.student_id ?? "",
        subject: row.subject.name,
        midterm_score: null,
        final_score: null,
        term: activeTermStr,
      })),
  ];

  const handleChangeSetting = (s: any) => {
    setActiveSettingId(s.id);
    setMidtermMax(s.midterm_max_score ?? 50);
    setFinalMax(s.final_max_score ?? 50);
    setScheduleDaysConfig(Array.isArray(s.schedule_days) ? s.schedule_days : [1, 2, 3, 4, 5]);
  };

  const handleLogout = async () => {
    if (!(await confirmLogout())) return;
    setIsLoggingOut(true);
    await logout();
    router.push("/login");
  };

  const handleChangePassword = async () => {
    const { value: newPassword } = await Swal.fire({
      title: "เปลี่ยนรหัสผ่าน",
      input: "password",
      inputAttributes: { autocomplete: "new-password" },
      inputLabel: "รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)",
      inputPlaceholder: "กรอกรหัสผ่านใหม่",
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--primary)",
      inputValidator: (value) => { if (!value || value.length < 6) return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร!"; }
    });
    if (newPassword) {
      try {
        const res = await fetch("/api/me", {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ newPassword }),
        });
        if (res.ok) Swal.fire("สำเร็จ!", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "success");
        else { const data = await res.json(); Swal.fire("ข้อผิดพลาด", data.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้", "error"); }
      } catch {
        Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
      }
    }
  };

  const handleConnectGoogle = async () => {
    if (user?.email) {
      const result = await Swal.fire({
        title: "การเชื่อมต่อบัญชีโซเชียล",
        text: `คุณเชื่อมต่อบัญชีด้วยอีเมล ${user.email} อยู่ในขณะนี้`,
        icon: "info",
        showCancelButton: true,
        confirmButtonText: "ยกเลิกการเชื่อมต่อ",
        cancelButtonText: "ปิด",
        confirmButtonColor: "var(--destructive)",
        cancelButtonColor: "#6b7280"
      });

      if (result.isConfirmed) {
        Swal.fire({
          title: "กำลังดำเนินการ...",
          allowOutsideClick: false,
          didOpen: () => { Swal.showLoading(); }
        });

        try {
          const res = await fetch("/api/auth/unlink-account", { method: "POST" });
          if (res.ok) {
            await update();
            Swal.fire({
              icon: "success",
              title: "สำเร็จ",
              text: "ยกเลิกการเชื่อมต่อบัญชีโซเชียลเรียบร้อยแล้ว",
              timer: 1500
            }).then(() => {
              window.location.reload();
            });
          } else {
            throw new Error("ไม่สามารถยกเลิกการเชื่อมต่อได้");
          }
        } catch (err: any) {
          Swal.fire("ข้อผิดพลาด", err.message || "เกิดข้อผิดพลาดในการยกเลิกการเชื่อมต่อ", "error");
        }
      }
    } else {
      Swal.fire({
        title: "เชื่อมต่อบัญชีโซเชียล",
        text: "เลือกบริการที่คุณต้องการใช้เชื่อมต่อกับบัญชีของคุณ",
        icon: "question",
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: "ยกเลิก",
        cancelButtonColor: "#6b7280",
        html: `
          <div class="flex flex-col gap-3 mt-4 text-foreground text-left">
            <button id="link-google-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span class="text-sm text-foreground">เชื่อมต่อกับ Google</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-line-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-status-ok/30 hover:bg-status-ok-soft transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#06C755">
                  <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/>
                </svg>
                <span class="text-sm text-foreground">เชื่อมต่อกับ LINE</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-facebook-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#1877F2">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                <span class="text-sm text-foreground">เชื่อมต่อกับ Facebook</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        `,
        didOpen: () => {
          const googleBtn = document.getElementById("link-google-btn");
          const lineBtn = document.getElementById("link-line-btn");
          const facebookBtn = document.getElementById("link-facebook-btn");

          if (googleBtn) {
            googleBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-google/start";
            });
          }
          if (lineBtn) {
            lineBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-line/start";
            });
          }
          if (facebookBtn) {
            facebookBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-facebook/start";
            });
          }
        }
      });
    }
  };

  const calculateGPA = () => {
    const { gpa, credits, pending } = summarizeScores(
      termGrades.length > 0 ? scoreRows : [], scoreDefaults, { includeActivities: false });
    return { value: gpa === null ? "—" : gpa.toFixed(2), credits, pending };
  };

  const calculateCombinedYearGPA = () => {
    if (!activeSetting) return null;
    const yearSettings = settingsList.filter(s => s.academic_year === activeSetting.academic_year);
    if (yearSettings.length < 2) return null;

    const terms = yearSettings.map(setting => {
      const termSubjectList = subjectsList.filter(s => s.setting_id === setting.id);
      const grades = studentGrades.filter(g =>
        g.term === `${setting.term}/${setting.academic_year}` &&
        termSubjectList.some(s => s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase()));
      return {
        grades,
        rows: studentSubjects(termSubjectList, grades, yearClassroomIds[setting.id]),
        defaults: { midterm: Number(setting.midterm_max_score ?? 50), final: Number(setting.final_max_score ?? 50) },
      };
    });
    if (terms.some(yearTerm => yearTerm.grades.length === 0)) return null;

    const yearRows = combineTerms(terms);
    const noDefaults = { midterm: 0, final: 0 };
    const yearSummary = summarizeScores(yearRows, noDefaults);

    const subjects: { name: string; totalScore: number; totalMax: number; percent: number; credits: number; point: number; isActivity: boolean; pending?: boolean }[] = [];
    const activitySubjects: typeof subjects = [];
    let actTotalScore = 0;
    let actTotalMax = 0;

    yearRows.forEach(({ subject, grade }) => {
      const result = assessScore(grade, subject, noDefaults);
      if (result.status === "unscored") return;
      const isActivity = subject.subject_type === "activity";
      const pending = result.status === "pending";
      const credits = isActivity ? 0 : (Number(subject.credit_hours) || 1);
      if (isActivity && !pending) {
        actTotalScore += result.total;
        actTotalMax += result.max;
      }
      (isActivity ? activitySubjects : subjects).push({
        name: subject.name.trim(), totalScore: result.total, totalMax: result.max, percent: result.percent,
        credits, point: isActivity || pending ? 0 : gradePoint(result.percent), isActivity, pending,
      });
    });

    const useYearlyCombinedActivity = activitySubjects.length >= 2;
    let yearlyCombinedActivity: CombinedActivityResult | null = null;
    if (useYearlyCombinedActivity && activitySubjects.some(s => s.pending)) {
      yearlyCombinedActivity = { pending: true, totalScore: 0, totalMax: 0, percent: 0, pass: false, label: "รอคะแนน", ...PENDING_STYLE };
    } else if (useYearlyCombinedActivity && actTotalMax > 0) {
      const actPercent = (actTotalScore / actTotalMax) * 100;
      yearlyCombinedActivity = {
        totalScore: actTotalScore,
        totalMax: actTotalMax,
        percent: actPercent,
        pass: actPercent >= 50,
        label: actPercent >= 50 ? "ผ่าน" : "ไม่ผ่าน",
        color: actPercent >= 50
          ? "bg-status-ok-soft text-status-ok border-status-ok/30"
          : "bg-status-danger-soft text-status-danger border-status-danger/30",
        bar: actPercent >= 50 ? "bg-status-ok" : "bg-status-danger",
      };
    }

    const allSubjects = [...subjects, ...activitySubjects];
    allSubjects.sort((a, b) => a.name.localeCompare(b.name, "th"));

    if (allSubjects.length === 0) return null;
    const gpaValue = yearSummary.gpa === null ? "—" : yearSummary.gpa.toFixed(2);

    return {
      value: gpaValue,
      credits: yearSummary.credits,
      percentage: yearSummary.percentage === null ? null : truncatePercent(yearSummary.percentage),
      academicYear: activeSetting.academic_year,
      termCount: yearSettings.length,
      subjects: allSubjects,
      yearlyCombinedActivity,
      useYearlyCombinedActivity,
    };
  };

  // Only activities this student takes, and only those that collect scores.
  const term = termRecord?.settingId === activeSettingId ? termRecord : null;
  const scoredActivitySubjects = scoreRows
    .filter(row => row.subject.subject_type === "activity" &&
      (Number(row.subject.midterm_max_score) + Number(row.subject.final_max_score)) > 0)
    .map(row => row.subject);
  const useCombinedActivity = scoredActivitySubjects.length >= 2;

  const getCombinedActivityResult = (): CombinedActivityResult | null => {
    if (!useCombinedActivity) return null;
    let totalScore = 0;
    let totalMax = 0;
    let pending = false;
    scoredActivitySubjects.forEach(sub => {
      const g = filteredGrades.find(gr =>
        gr.subject.trim().toLowerCase() === sub.name.trim().toLowerCase()
      );
      const result = assessScore(g, sub, { midterm: midtermMax, final: finalMax });
      if (result.status === "pending") pending = true;
      totalMax += result.max;
      totalScore += result.total;
    });
    if (pending) return { pending: true, totalScore, totalMax, percent: 0, pass: false, label: "รอคะแนน", ...PENDING_STYLE };
    if (totalMax === 0) return null;
    const percent = (totalScore / totalMax) * 100;
    return {
      totalScore, totalMax, percent,
      pass: percent >= 50,
      label: percent >= 50 ? "ผ่าน" : "ไม่ผ่าน",
      color: percent >= 50
        ? "bg-status-ok-soft text-status-ok border-status-ok/30"
        : "bg-status-danger-soft text-status-danger border-status-danger/30",
      bar: percent >= 50 ? "bg-status-ok" : "bg-status-danger",
    };
  };

  if (isLoggingOut) return <LoadingScreen title="กำลังออกจากระบบ..." subtitle="ขอบคุณที่ใช้งานระบบ" />;
  if (isClient && !loading && !initialDataLoading && !currentStudent && initialError) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-background text-foreground">
        <div className="w-full max-w-md">
          <LoadError title="โหลดข้อมูลนักเรียนไม่สำเร็จ" message={initialError} onRetry={() => setReloadKey(k => k + 1)} onLogout={handleLogout} />
        </div>
      </main>
    );
  }
  if (!isClient || loading || !currentStudent || initialDataLoading) return <LoadingScreen title="กำลังโหลดข้อมูล..." subtitle="โปรดรอสักครู่ ระบบกำลังดึงข้อมูลส่วนตัวของคุณ" />;

  const gpaData = calculateGPA();
  const gpaNum = parseFloat(gpaData.value);
  const combinedGpaData = calculateCombinedYearGPA();
  const classroom = classrooms.find(c => c.id === currentStudent.classroom_id);
  const myScheduleToday = (() => {
    const today = new Date().getDay();
    return scheduleEntries.filter(e => e.classroom_id === currentStudent.classroom_id && Number(e.day_of_week) === today);
  })();

  const gpaColor = Number.isNaN(gpaNum) ? "text-muted-foreground" : gpaNum >= 3.5 ? "text-status-ok" : gpaNum >= 2.5 ? "text-primary" : gpaNum >= 1.5 ? "text-status-warn" : "text-status-danger";
  const gpaRingColor = Number.isNaN(gpaNum) ? "border-border" : gpaNum >= 3.5 ? "border-status-ok/30" : gpaNum >= 2.5 ? "border-primary/30" : gpaNum >= 1.5 ? "border-status-warn/30" : "border-status-danger/30";

  const isManualReleased = activeSetting?.is_grade_released !== false;
  const releaseDateStr = activeSetting?.grade_release_date || null;

  let isGradeReleased = true;

  if (releaseDateStr && releaseDateStr.trim() !== "") {
    const targetTime = new Date(releaseDateStr).getTime();
    const now = new Date().getTime();
    isGradeReleased = now >= targetTime;
  } else {
    isGradeReleased = isManualReleased;
  }

  const gradesCount = isGradeReleased && !gradesError ? filteredGrades.length : 0;
  const retry = () => { setEvalResult(null); setReloadKey(k => k + 1); };
  const gradesFailed = <LoadError title="โหลดคะแนนและรายวิชาไม่สำเร็จ" onRetry={retry} />;

  const handleExportStudentSchedule = (lang: "th" | "ms-rumi" | "ms-jawi" = "th") => {
    if (!schedulePeriods.length || !currentStudent) return;
    const myEntries = scheduleEntries.filter(e => e.classroom_id === currentStudent.classroom_id);
    if (!myEntries.length) return;

    const isJawi = lang === "ms-jawi";
    const dir = isJawi ? "rtl" : "ltr";
    const t = (th: string, rumi: string, jawi: string) =>
      isJawi ? jawi : lang === "ms-rumi" ? rumi : th;

    const dayNameMap: Record<number, { th: string; rumi: string; jawi: string }> = {
      1: { th: "วันจันทร์", rumi: "Isnin", jawi: "اثنين" },
      2: { th: "วันอังคาร", rumi: "Selasa", jawi: "ثلاث" },
      3: { th: "วันพุธ", rumi: "Rabu", jawi: "رابو" },
      4: { th: "วันพฤหัสบดี", rumi: "Khamis", jawi: "خميس" },
      5: { th: "วันศุกร์", rumi: "Jumaat", jawi: "جمعة" },
      6: { th: "วันเสาร์", rumi: "Sabtu", jawi: "سبت" },
      0: { th: "วันอาทิตย์", rumi: "Ahad", jawi: "احد" },
    };

    const studentName = currentStudent.name;
    // The timetable is always the term in progress, not the term picked for grades.
    const scheduleTermStr = currentScheduleSetting ? `${currentScheduleSetting.term}/${currentScheduleSetting.academic_year}` : "";
    const classroomDisplay = classroom ? getClassroomName(classroom, lang) : "";
    const dateStr = new Date().toLocaleDateString(lang === "th" ? "th-TH" : "ms-MY", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const thBase = "padding:6px 6px;background:#1e293b;color:#f8fafc;font-size:10px;font-weight:700;text-align:center;border:1px solid #334155;";
    const dayColHeader = `<th style="${thBase}text-align:${isJawi ? "right" : "left"};min-width:85px;">${t("วัน / คาบ", "Hari / Masa", "هاري / ماس")}</th>`;
    const periodHeaders = schedulePeriods.map(p => {
      if (p.is_break) {
        return `<th style="${thBase}background:#334155;min-width:50px;">
          <div>${escapeHtml(p.label || t("พัก", "Rehat", "ريحت"))}</div>
          <div style="font-size:8px;font-weight:400;opacity:0.85;">${escapeHtml(p.start_time)}–${escapeHtml(p.end_time)}</div>
        </th>`;
      }
      return `<th style="${thBase}min-width:85px;">
        ${p.label ? `<div style="font-size:8px;color:#fbbf24;font-weight:700;">${escapeHtml(p.label)}</div>` : ""}
        <div>${t("คาบ", "Masa", "ماس")} ${escapeHtml(p.period_no)}</div>
        <div style="font-size:8px;font-weight:400;opacity:0.85;">${escapeHtml(p.start_time)}–${escapeHtml(p.end_time)}</div>
      </th>`;
    }).join("");

    const rows = scheduleActiveDays.map(d => {
      const dayLabelObj = dayNameMap[d.value];
      const dayLabel = dayLabelObj ? t(dayLabelObj.th, dayLabelObj.rumi, dayLabelObj.jawi) : `${t("วัน", "", "")}${d.label}`;
      const dayCell = `<td style="padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle;color:#1e293b;text-align:${isJawi ? "right" : "left"};">${escapeHtml(dayLabel)}</td>`;
      const cells = schedulePeriods.map(p => {
        if (p.is_break) {
          return `<td style="padding:4px;text-align:center;background:#f1f5f9;border:1px solid #e2e8f0;color:#94a3b8;font-size:9px;vertical-align:middle;">${escapeHtml(p.label || t("พัก", "Rehat", "ريحت"))}</td>`;
        }
        const entry = myEntries.find(e => Number(e.day_of_week) === d.value && e.period_id === p.id);
        if (!entry) return `<td style="border:1px solid #e2e8f0;text-align:center;color:#cbd5e1;vertical-align:middle;">—</td>`;

        const matchedSub =
          subjectsList.find(s => s.id === entry.subject_id) ||
          subjectsList.find(s => s.setting_id === currentScheduleSettingId && s.name?.trim().toLowerCase() === entry.subject_name?.trim().toLowerCase());
        const subjectDisplay =
          lang === "ms-jawi"
            ? (matchedSub?.name_jawi || entry.subject_name)
            : lang === "ms-rumi"
            ? (matchedSub?.name_rumi || entry.subject_name)
            : entry.subject_name;

        const tDisplay = entry.teacher_name || (entry.teacher_names?.join(", ") || "");
        const key = tDisplay || entry.subject_name || "";
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
        const resolved = resolveTeacherColor(entry.teacher_color, hash % 16);
        const teacherLabel = tDisplay ? (lang === "th" ? `อ.${tDisplay}` : tDisplay) : "";
        return `<td style="padding:6px 5px;border:1px solid ${escapeHtml(resolved.border)};background:${escapeHtml(resolved.bg)};color:${resolved.text};text-align:center;vertical-align:middle;">
          <div style="font-size:11px;font-weight:700;line-height:1.25;">${escapeHtml(subjectDisplay)}</div>
          ${teacherLabel ? `<div style="font-size:9px;opacity:0.9;margin-top:2px;">${escapeHtml(teacherLabel)}</div>` : ""}
        </td>`;
      }).join("");
      return `<tr>${dayCell}${cells}</tr>`;
    }).join("");

    const titleText = t("ตารางเรียน", "Jadual Waktu", "جدوال وقتو");
    const classPrefix = t("ห้อง", "Kelas", "كلس");
    const termPrefix = t("เทอม", "Penggal", "ڤڠݢل");
    const issuedPrefix = t("ออกรายงาน ณ", "Dikeluarkan pada", "دكلواركن ڤد");
    const printBtnText = t("พิมพ์ / บันทึก PDF", "Cetak / Simpan PDF", "چيتق / سيمڤن PDF");

    const html = `<!DOCTYPE html><html lang="${isJawi ? "ms-Arab" : lang}" dir="${dir}"><head><meta charset="UTF-8"><title>${titleText} · ${escapeHtml(studentName)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:${isJawi ? "'Noto Naskh Arabic','Amiri',serif" : "'Sarabun','Inter',ui-sans-serif,system-ui,sans-serif"};background:#fff;color:#1e293b;padding:20px;direction:${dir};text-align:${isJawi ? "right" : "left"};}
  h1{font-size:18px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:12px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;${isJawi ? "left:12px;" : "right:12px;"}padding:8px 18px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);}
  @media print{.print-btn{display:none;} @page{margin:1cm;size:A4 landscape;}}
</style>
</head><body>
<button class="print-btn" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>${printBtnText}</button>
<h1>${titleText} · ${escapeHtml(studentName)} · ${classPrefix} ${escapeHtml(classroomDisplay)}</h1>
<div class="meta">${termPrefix} ${escapeHtml(scheduleTermStr)} · ${issuedPrefix} ${dateStr}</div>
<table style="width:100%;border-collapse:collapse;font-family:inherit;">
  <thead><tr>${dayColHeader}${periodHeaders}</tr></thead>
  <tbody>${rows}</tbody>
</table>
</body></html>`;
    const win = openPrintWindow();
    if (win) { win.document.write(html); win.document.close(); }
  };

  return (
    <div className="student-shell min-h-screen flex flex-col relative bg-background text-foreground">

      <Header
        studentName={currentStudent.name}
        studentCode={currentStudent.student_id}
        classroomName={formatClassroomOption(classroom)}
        userEmail={user?.email}
        onConnectGoogle={handleConnectGoogle}
        onChangePassword={handleChangePassword}
        onLogout={handleLogout}
        schoolId={user?.school_id}
      />

      <TabNav activeTab={activeTab} setActiveTab={setActiveTab} gradesCount={gradesCount} />

      {/* ── MAIN ── */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-5 sm:py-8 md:pb-10">
        <h1 className="sr-only">{NAV_TABS.find(tab => tab.key === activeTab)?.label}</h1>
        {tabLoading ? (
          <div className="min-h-80 flex flex-col items-center justify-center gap-3 text-center">
            <span className="h-9 w-9 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">กำลังโหลดข้อมูล...</p>
          </div>
        ) : <>
        {activeTab === "overview" && (
          <div className="space-y-8">
            {scheduleError
              ? <LoadError title="โหลดตารางเรียนไม่สำเร็จ" onRetry={retry} />
              : <NowNext entries={myScheduleToday} periods={schedulePeriods} onOpenSchedule={() => setActiveTab("schedule")} />}
            {gradesError ? gradesFailed : <OverviewTab
              settingsList={settingsList}
              activeSettingId={activeSettingId}
              onChangeSetting={handleChangeSetting}
              gpaValue={gpaData.value}
              gpaCredits={gpaData.credits}
              gpaPending={gpaData.pending}
              gpaColor={gpaColor}
              gpaRingColor={gpaRingColor}
              filteredGrades={filteredGrades}
              subjectsList={subjectsList}
              midtermMax={midtermMax}
              finalMax={finalMax}
              setActiveTab={setActiveTab}
            />}
          </div>
        )}

        {activeTab === "grades" && !gradesError && (
          <div role="group" aria-label="ช่วงของผลการเรียน" className="mb-5 flex w-full sm:w-72 rounded-xl border border-border bg-card p-1">
            {([["term", "รายเทอม"], ["year", "ทั้งปี"]] as const).map(([view, label]) => (
              <button
                key={view}
                type="button"
                aria-pressed={gradesView === view}
                onClick={() => setGradesView(view)}
                className={`flex-1 min-h-9 rounded-lg text-sm font-semibold ${gradesView === view ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeTab === "grades" && (gradesError ? gradesFailed : gradesView === "term" &&
          <GradesTab
            studentName={currentStudent.name}
            studentCode={currentStudent.student_id}
            studentNumber={term?.studentNumber}
            classroom={term?.classroom}
            classroomName={formatClassroomOption(term?.classroom)}
            homeroomTeacherNames={term?.classroom?.homeroom_teacher_names || []}
            homeroomTeacherIds={term?.classroom?.homeroom_teacher_ids || []}
            schoolId={user?.school_id}
            activeTermStr={activeTermStr}
            academicHead={activeSetting?.academic_head || null}
            settingsList={settingsList}
            activeSettingId={activeSettingId}
            onChangeSetting={handleChangeSetting}
            filteredGrades={filteredGrades}
            scoreSummary={scoreSummary}
            gpaValue={gpaData.value}
            gpaCredits={gpaData.credits}
            gpaPending={gpaData.pending}
            gpaNum={gpaNum}
            gpaColor={gpaColor}
            useCombinedActivity={useCombinedActivity}
            getCombinedActivityResult={getCombinedActivityResult}
            scoredActivitySubjects={scoredActivitySubjects}
            subjectsList={subjectsList}
            midtermMax={midtermMax}
            finalMax={finalMax}
            ranking={myRanking}
            onGradesReleased={handleGradesReleased}
          />
        )}

        {activeTab === "grades" && !gradesError && gradesView === "year" && (
          <YearlyAverageTab combinedGpaData={combinedGpaData} settingsList={settingsList} academicYear={activeSetting?.academic_year} />
        )}

        {activeTab === "schedule" && (scheduleError || gradesError ?
          <LoadError title="โหลดตารางเรียนไม่สำเร็จ" onRetry={retry} /> :
          <ScheduleTab
            schedulePeriods={schedulePeriods}
            scheduleEntries={scheduleEntries}
            classroomId={currentStudent.classroom_id}
            activeDays={scheduleActiveDays}
            onExport={handleExportStudentSchedule}
          />
        )}

        {activeTab === "evaluation" && (evalOpen && evalResult?.settingId === evalId && evalResult?.failed ?
          <LoadError title="โหลดผลการประเมินไม่สำเร็จ" onRetry={retry} /> :
          <EvaluationTab
            activeTermStr={evalSetting ? `${evalSetting.term}/${evalSetting.academic_year}` : ""}
            settingsList={settingsList}
            activeSettingId={evalId ?? null}
            onChangeSetting={setting => setEvalSettingId(setting.id)}
            evalTopics={evalTopics}
            evalSummary={evalSummary}
            evalLoading={evalOpen && evalResult?.settingId !== evalId}
          />
        )}

        </>}
        <div className={activeTab === "overview" && !tabLoading ? "mt-8" : "hidden"}>
          <CalendarTimeline
            schoolId={user?.school_id}
            academicYear={activeSetting?.academic_year}
            userRole="student"
          />
        </div>
        {newsStamp > 0 && (
          <div hidden={activeTab !== "news"}>
            <NewsTab key={newsStamp} />
          </div>
        )}
      </main>
      {user && <ChatWidget userId={user.id} userRole="student" mobileDockId="chat-dock" />}
    </div>
  );
}
