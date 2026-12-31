"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/useAuth";
import ChatWidget from "../components/ChatWidget";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation";
import {
  findGrade,
  gradesOfStudent,
  NAV_TABS,
  type DBStudent,
  type DBGrade,
  type DBClassroom,
  type DBSubject,
  type SchedulePeriod,
  type ScheduleEntry,
  type Tab,
  type EvaluationTopic,
  type EvaluationRecord,
  type AttendanceYearlyRow,
  ALL_DAYS,
  getScoreState,
} from "./components/types";
import { type ScoreRows, toSavedRow, applyDraftUpdate, dropSentDrafts } from "./components/scoreDrafts";
import { request, getList } from "./components/request";
import LoadError from "./components/LoadError";
import SubjectClassroomPicker from "./components/SubjectClassroomPicker";
import { checkScores, parseScore } from "../lib/gradeRules";
import { isEvaluationTermOpen } from "../lib/evaluation";
import { escapeHtml } from "../lib/escapeHtml";
import LoadingScreen from "./components/LoadingScreen";
import SkeletonTeacherPortal from "./components/SkeletonTeacherPortal";
import Header from "./components/Header";
import TabNav from "./components/TabNav";
import EnterGradesTab from "./components/tabs/EnterGradesTab";
import StatusTab from "./components/tabs/StatusTab";
import HomeroomTab from "./components/tabs/HomeroomTab";
import YearlyAverageTab from "./components/tabs/YearlyAverageTab";
import ScheduleTab from "./components/tabs/ScheduleTab";
import EvaluateTab, { type EvalDrafts } from "./components/tabs/EvaluateTab";
import AttendanceTab from "./components/tabs/AttendanceTab";
import DashboardTab from "./components/tabs/DashboardTab";
import CorrespondenceTab from "../components/CorrespondenceTab";
import NewsTab from "./components/tabs/NewsTab";
import PastScoresTab from "./components/tabs/PastScoresTab";
import CalendarTimeline from "../components/CalendarTimeline";
import { studentSubjects, summarizeScores } from "../lib/studentScore";
import { confirmLogout } from "../lib/confirmLogout";

export default function TeacherPortal() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [students, setStudents] = useState<DBStudent[]>([]);
  const [grades, setGrades] = useState<DBGrade[]>([]);
  const [classrooms, setClassrooms] = useState<DBClassroom[]>([]);
  const [subjectsList, setSubjectsList] = useState<DBSubject[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);
  const [activeSettingId, setActiveSettingId] = useState<number | null>(null);
  const [scheduleDaysConfig, setScheduleDaysConfig] = useState<number[]>([1, 2, 3, 4, 5]);
  const router = useRouter();

  const { user: teacherUser, loading, logout, token, update } = useAuth();
  const teacherId = teacherUser?.id;
  const teacherRole = teacherUser?.role;
  const [homeroomClass, setHomeroomClass] = useState<DBClassroom | null>(null);
  // Keep a separate data set for the Homeroom tab. The portal's main data set is
  // intentionally limited to the current term, while this tab can show past terms.
  const [homeroomTermData, setHomeroomTermData] = useState<{
    settingId: number;
    classroom: DBClassroom | null;
    students: DBStudent[];
    grades: DBGrade[];
    subjects: DBSubject[];
    failed?: boolean;
  } | null>(null);

  const [rankingsData, setRankingsData] = useState<{
    student_id: string; student_name: string; student_number: number | null;
    classroom_id: string; classroom_name: string; total_score: number; max_possible: number;
    percentage: number; gpa: number; subject_count: number;
    pending_count: number; school_rank: number | null; classroom_rank: number | null; school_total: number; classroom_total: number;
  }[]>([]);
  const [rankingsLoaded, setRankingsLoaded] = useState(false);
  const [rankingsRetryTrigger, setRankingsRetryTrigger] = useState(0);
  const [combinedAvailable, setCombinedAvailable] = useState(false);
  const [otherTermSettings, setOtherTermSettings] = useState<{ id: number; term: string; academic_year: string }[]>([]);
  const [rankingTermSettingId, setRankingTermSettingId] = useState<number | null>(null);
  const [rankingsCombinedData, setRankingsCombinedData] = useState<typeof rankingsData>([]);
  const [rankingsCombinedLoaded, setRankingsCombinedLoaded] = useState(false);

  const [isGradingActive, setIsGradingActive] = useState(true);
  const [settingsStartDate, setSettingsStartDate] = useState("");
  const [settingsEndDate, setSettingsEndDate] = useState("");
  const [midtermMax, setMidtermMax] = useState(50);
  const [finalMax, setFinalMax] = useState(50);

  const [enterTerm, setEnterTerm] = useState("1/2568");
  // Unsaved score edits only, grouped by term/subject/classroom/display mode.
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, ScoreRows>>({});

  const [statusTerm, setStatusTerm] = useState("1/2568");

  const [schedulePeriods, setSchedulePeriods] = useState<SchedulePeriod[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);

  // Evaluations State (คุณลักษณะอันพึงประสงค์ / อ่าน คิดวิเคราะห์ เขียน)
  const [evalTopics, setEvalTopics] = useState<EvaluationTopic[]>([]);
  // Keyed by subject so a slow response can never land under another subject.
  const [evalRecordsBySubject, setEvalRecordsBySubject] = useState<Record<string, EvaluationRecord[]>>({});
  const [evalDrafts, setEvalDrafts] = useState<Record<string, EvalDrafts>>({});
  const [evalSaving, setEvalSaving] = useState(false);

  // Attendance State (เช็คชื่อการมาเรียนของแต่ละวิชา)
  // Saved rows and unsaved edits, both keyed by subject/classroom/year. A key is
  // absent from "saved" until it has loaded, and nothing can be saved before that.
  const [attendanceSaved, setAttendanceSaved] = useState<Record<string, Record<string, AttendanceYearlyRow>>>({});
  const [attendanceDrafts, setAttendanceDrafts] = useState<Record<string, Record<string, AttendanceYearlyRow>>>({});
  const [attendanceErrorKey, setAttendanceErrorKey] = useState("");
  const [attendanceReload, setAttendanceReload] = useState(0);
  const [attendanceTotalWeeks, setAttendanceTotalWeeks] = useState(0);
  const [attendanceSaving, setAttendanceSaving] = useState(false);

  // Load failures are tracked apart from empty results.
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [scheduleError, setScheduleError] = useState(false);
  const [combinedError, setCombinedError] = useState(false);
  const [scheduleReload, setScheduleReload] = useState(0);
  const [rankingsError, setRankingsError] = useState(false);
  const [combinedRankError, setCombinedRankError] = useState(false);
  const [combinedRankReload, setCombinedRankReload] = useState(0);
  const [termReload, setTermReload] = useState(0);
  const [evalTopicsError, setEvalTopicsError] = useState(false);
  const [evalTopicsReload, setEvalTopicsReload] = useState(0);
  const [evalErrorSubject, setEvalErrorSubject] = useState("");

  const [gradeSaving, setGradeSaving] = useState(false);
  const gradeSavingRef = useRef(false);
  const leavingRef = useRef(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // จัดการผลลัพธ์จากการเชื่อมต่อบัญชี
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linked = params.get("linked");
    const linkError = params.get("linkError");

    if (linked) {
      window.history.replaceState({}, "", "/teacher");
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
      window.history.replaceState({}, "", "/teacher");
      Swal.fire("ข้อผิดพลาด", linkError, "error");
    }
  }, [update]);

  useEffect(() => {
    if (loading) return;
    if (!teacherId || (teacherRole !== "teacher" && teacherRole !== "admin")) {
      router.push("/login");
      return;
    }
    if (!token) return;

    let cancelled = false;
    const auth = { headers: { Authorization: `Bearer ${token}` } };
    const loadInitialData = async () => {
      setInitialDataLoading(true);
      setLoadError("");
      try {
        const result = await request<{
          id: number; term: string; academic_year: string; load_failed?: boolean;
          start_date?: string; end_date?: string; schedule_days?: number[];
          midterm_max_score?: number; final_max_score?: number; attendance_total_weeks?: number;
        }>("/api/public/settings");
        if (!result.ok) throw new Error(result.error);
        const setting = result.data;
        if (setting.load_failed) throw new Error("ระบบอ่านข้อมูลภาคเรียนไม่ได้ในขณะนี้");
        if (cancelled) return;

        const termStr = `${setting.term}/${setting.academic_year}`;
        setEnterTerm(termStr);
        setStatusTerm(termStr);
        setSettingsStartDate(setting.start_date ?? "");
        setSettingsEndDate(setting.end_date ?? "");
        setMidtermMax(setting.midterm_max_score ?? 50);
        setFinalMax(setting.final_max_score ?? 50);
        setAttendanceTotalWeeks(Number(setting.attendance_total_weeks ?? 0));
        setActiveSettingId(setting.id);
        if (Array.isArray(setting.schedule_days)) setScheduleDaysConfig(setting.schedule_days);
        // The entry window is defined in Thai local dates, not UTC.
        const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
        setIsGradingActive(todayStr >= (setting.start_date ?? "") && todayStr <= (setting.end_date ?? ""));

        // Request only the active term's records. Fetching every historic row
        // made each teacher login slower as a school accumulated data.
        const settingQuery = setting.id ? `?settingId=${setting.id}` : "";
        const [studentList, subjectList, gradeList, classroomList] = await Promise.all([
          getList<DBStudent>(`/api/students${settingQuery}`, auth),
          getList<DBSubject>(`/api/subjects${settingQuery}`, auth),
          getList<DBGrade>(`/api/grades?term=${encodeURIComponent(termStr)}`, auth),
          getList<DBClassroom>("/api/public/classrooms"),
        ]);
        if (cancelled) return;
        setStudents(studentList);
        setSubjectsList(subjectList);
        setGrades(gradeList);
        setClassrooms(classroomList);
        setHomeroomClass(classroomList.find(c => c.homeroom_teacher_ids?.includes(teacherId)) || null);
      } catch (error) {
        console.error(error);
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "โหลดข้อมูลไม่สำเร็จ");
      }
      if (!cancelled) setInitialDataLoading(false);
    };
    void loadInitialData();

    setScoreDrafts({});
    setAttendanceDrafts({});
    setAttendanceSaved({});
    setEvalRecordsBySubject({});
    return () => { cancelled = true; };
  }, [loading, teacherId, teacherRole, token, router, reloadKey]);

  // The login success dialog is created on /login and can survive the client
  // navigation. Close it as soon as this portal has finished its initial load.
  useEffect(() => {
    if (!initialDataLoading) Swal.close();
  }, [initialDataLoading]);

  const ACTIVE_DAYS = ALL_DAYS.filter(d => scheduleDaysConfig.includes(d.value));

  const mySubjects = (teacherUser?.role === "admin"
    ? subjectsList.filter(s => s.setting_id === activeSettingId)
    : subjectsList.filter(s => (s.teacher_id === teacherId || s.teacher_ids?.includes(teacherId ?? "")) && s.setting_id === activeSettingId)
  )
    .filter(s => (Number(s.midterm_max_score) || 0) + (Number(s.final_max_score) || 0) > 0)
    .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th"));

  // Keep all assigned classrooms for teaching-related features, but only send
  // score-enabled classrooms to grade entry and grade status screens.
  const gradeSubjects = mySubjects
    .map(subject => ({
      ...subject,
      classroom_ids: (subject.classroom_ids || []).filter(
        classroomId => !(subject.score_disabled_classroom_ids || []).includes(classroomId)
      ),
    }))
    .filter(subject => (subject.classroom_ids || []).length > 0);

  // One subject and classroom choice for every class-based view, remembered per
  // teacher on this device. A view only sees it while it is valid there.
  const pickStorageKey = `teacher-pick:${teacherId ?? ""}`;
  const [pickState, setPickState] = useState<{ key: string; subjectId: string; classroomId: string } | null>(null);
  const readPick = () => {
    if (pickState?.key === pickStorageKey) return pickState;
    const empty = { key: pickStorageKey, subjectId: "", classroomId: "" };
    if (!teacherId || typeof window === "undefined") return empty;
    try {
      const stored = JSON.parse(window.localStorage.getItem(pickStorageKey) ?? "null");
      return { ...empty, subjectId: String(stored?.subjectId ?? ""), classroomId: String(stored?.classroomId ?? "") };
    } catch {
      return empty;
    }
  };
  const pick = readPick();
  const rememberPick = (subjectId: string, classroomId: string) => {
    setPickState({ key: pickStorageKey, subjectId, classroomId });
    try {
      window.localStorage.setItem(pickStorageKey, JSON.stringify({ subjectId, classroomId }));
    } catch {
      // Private browsing may refuse storage; the choice still holds for this visit.
    }
  };

  const isGradeView = activeTab === "enter" || activeTab === "status";
  const isPickView = isGradeView || activeTab === "attendance" || activeTab === "evaluate";
  const pickSubjects = isGradeView ? gradeSubjects : mySubjects;
  const pickedSubject = pickSubjects.find(s => s.id === pick.subjectId);
  const pickRooms = classrooms.filter(c => pickedSubject?.classroom_ids?.includes(c.id));
  // A subject taught in only one room needs no second choice.
  const pickedClassroomId = pickRooms.some(c => c.id === pick.classroomId)
    ? pick.classroomId
    : pickRooms.length === 1 ? pickRooms[0].id : "";

  const enterSubject = pickedSubject?.name ?? "";
  const enterClassroom = pickedClassroomId;
  const statusSubject = enterSubject;
  const statusClassroom = pickedClassroomId;
  const attendanceSubjectId = pickedSubject?.id ?? "";
  const attendanceClassroomId = pickedClassroomId;
  const evalSubjectId = pickedSubject?.id ?? "";
  const evalClassroomId = pickedClassroomId;

  useEffect(() => {
    if (!token || !activeSettingId || !["dashboard", "schedule", "homeroom", "yearly-average"].includes(activeTab)) return;
    const auth = { headers: { Authorization: `Bearer ${token}` } };
    Promise.all([
      getList<SchedulePeriod>(`/api/schedule-periods?settingId=${activeSettingId}`, auth),
      getList<ScheduleEntry>(`/api/schedules?settingId=${activeSettingId}`, auth),
    ])
      .then(([periods, entries]) => {
        setSchedulePeriods(periods);
        setScheduleEntries(entries);
        setScheduleError(false);
      })
      .catch(err => {
        console.error(err);
        setScheduleError(true);
      });
    request<{ combined_available?: boolean; settings?: { id: number; term: string; academic_year: string }[] }>(`/api/grades/rankings/check-combined?settingId=${activeSettingId}`, auth)
      .then(result => {
        if (!result.ok) {
          setCombinedError(true);
          return;
        }
        setCombinedError(false);
        setCombinedAvailable(result.data.combined_available === true);
        if (Array.isArray(result.data.settings)) setOtherTermSettings(result.data.settings);
      });
    setRankingTermSettingId(null);
  }, [token, activeSettingId, activeTab, scheduleReload]);

  useEffect(() => {
    if (!token || !activeSettingId || activeTab !== "homeroom") return;
    const sid = rankingTermSettingId || activeSettingId;
    setRankingsLoaded(false);
    setRankingsData([]);
    setRankingsError(false);
    let cancelled = false;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout

    fetch(`/api/grades/rankings?settingId=${sid}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    })
      .then(r => {
        clearTimeout(timeoutId);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(data => {
        if (cancelled) return;
        if (!Array.isArray(data)) throw new Error("Invalid rankings response");
        setRankingsData(data);
        setRankingsLoaded(true);
      })
      .catch(err => {
        clearTimeout(timeoutId);
        // A request aborted by leaving the tab or switching term is not a failure.
        if (cancelled) return;
        console.error("Rankings fetch error:", err);
        setRankingsData([]);
        setRankingsError(true);
        setRankingsLoaded(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [token, activeSettingId, rankingTermSettingId, activeTab, rankingsRetryTrigger]);

  useEffect(() => {
    if (!token || !activeSettingId || !teacherId || activeTab !== "homeroom") return;

    const settingId = rankingTermSettingId || activeSettingId;
    const setting = otherTermSettings.find(item => item.id === settingId);
    const term = settingId === activeSettingId
      ? enterTerm
      : setting
        ? `${setting.term}/${setting.academic_year}`
        : "";
    if (!term) return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000); // 20 second timeout

    Promise.all([
      fetch(`/api/public/classrooms?settingId=${settingId}`, { signal: controller.signal }),
      fetch(`/api/students?settingId=${settingId}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      }),
      fetch(`/api/subjects?settingId=${settingId}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      }),
      fetch(`/api/grades?term=${encodeURIComponent(term)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      }),
    ])
      .then(async ([classroomsRes, studentsRes, subjectsRes, gradesRes]) => {
        clearTimeout(timeoutId);
        const responses = [classroomsRes, studentsRes, subjectsRes, gradesRes];
        if (responses.some(res => !res.ok)) throw new Error("Homeroom term data request failed");
        const [termClassrooms, termStudents, termSubjects, termGrades] = await Promise.all(responses.map(res => res.json()));
        if (cancelled) return;
        const classroomList = Array.isArray(termClassrooms) ? termClassrooms as DBClassroom[] : [];
        setHomeroomTermData({
          settingId,
          classroom: classroomList.find(item => item.homeroom_teacher_ids?.includes(teacherId)) || null,
          students: Array.isArray(termStudents) ? termStudents as DBStudent[] : [],
          grades: Array.isArray(termGrades) ? termGrades as DBGrade[] : [],
          subjects: Array.isArray(termSubjects) ? termSubjects as DBSubject[] : [],
        });
      })
      .catch(err => {
        clearTimeout(timeoutId);
        if (!cancelled) {
          console.error('Homeroom term data fetch error:', err);
          setHomeroomTermData({
            settingId,
            classroom: null,
            students: [],
            grades: [],
            subjects: [],
            failed: true,
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [token, activeSettingId, rankingTermSettingId, activeTab, otherTermSettings, teacherId, enterTerm, termReload]);

  useEffect(() => {
    if (!token || !activeSettingId || !combinedAvailable || activeTab !== "yearly-average") {
      setRankingsCombinedData([]);
      setRankingsCombinedLoaded(false);
      return;
    }
    setRankingsCombinedLoaded(false);
    setCombinedRankError(false);
    getList<(typeof rankingsData)[number]>(`/api/grades/rankings?settingId=${activeSettingId}&mode=combined`, { headers: { Authorization: `Bearer ${token}` } })
      .then(data => {
        setRankingsCombinedData(data);
        setRankingsCombinedLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setCombinedRankError(true);
      });
  }, [token, activeSettingId, combinedAvailable, activeTab, combinedRankReload]);

  useEffect(() => {
    if (!token || activeTab !== "evaluate") return;
    getList<EvaluationTopic>("/api/evaluations/topics", { headers: { Authorization: `Bearer ${token}` } })
      .then(topics => {
        setEvalTopics(topics);
        setEvalTopicsError(false);
      })
      .catch(err => {
        console.error(err);
        setEvalTopicsError(true);
      });
  }, [token, activeTab, evalTopicsReload]);

  const loadEvalRecords = useCallback(async (subjectId: string, authToken: string) => {
    setEvalErrorSubject(prev => (prev === subjectId ? "" : prev));
    try {
      const records = await getList<EvaluationRecord>(`/api/evaluations?subjectId=${subjectId}`, { headers: { Authorization: `Bearer ${authToken}` } });
      setEvalRecordsBySubject(prev => ({ ...prev, [subjectId]: records }));
    } catch (error) {
      console.error(error);
      setEvalErrorSubject(subjectId);
    }
  }, []);

  useEffect(() => {
    if (!token || activeTab !== "evaluate" || !evalSubjectId) return;
    void loadEvalRecords(evalSubjectId, token);
  }, [token, activeTab, evalSubjectId, loadEvalRecords]);

  const currentSubjectObj = subjectsList.find(s => s.name?.trim().toLowerCase() === enterSubject?.trim().toLowerCase() && s.setting_id === activeSettingId);
  const currentSubjectType = currentSubjectObj?.subject_type ?? "main";
  const currentDisplayMode = currentSubjectObj?.score_display_mode ?? "separate";
  const isCombined = currentSubjectType === "activity" && currentDisplayMode === "combined";

  const currentClassroomStudents = students.filter(s => s.classroom_id === enterClassroom);
  const savedScores: ScoreRows = {};
  currentClassroomStudents.forEach(s => {
    const existing = findGrade(grades, s.student_id, enterSubject, enterTerm);
    savedScores[s.student_id] = toSavedRow(existing, isCombined);
  });

  const draftKey = [enterTerm, enterSubject.trim().toLowerCase(), enterClassroom, isCombined ? "combined" : "separate"].join("|");
  const currentDrafts: ScoreRows = scoreDrafts[draftKey] ?? {};
  const rowScores: ScoreRows = { ...savedScores, ...currentDrafts };

  const setRowScores = (updater: (prev: ScoreRows) => ScoreRows) => {
    setScoreDrafts(prev => ({ ...prev, [draftKey]: applyDraftUpdate(prev[draftKey] ?? {}, savedScores, updater) }));
  };

  // Call with only the rows the server accepted; everything else stays a draft.
  const commitScores = (savedGrades: DBGrade[], sent: ScoreRows) => {
    const ids = new Set(savedGrades.map(g => g.id));
    setGrades(prev => [...prev.filter(g => !ids.has(g.id)), ...savedGrades]);
    setScoreDrafts(prev => ({ ...prev, [draftKey]: dropSentDrafts(prev[draftKey] ?? {}, sent) }));
  };

  const handleRetryRankings = () => {
    setRankingsRetryTrigger(prev => prev + 1);
  };

  const signOutNow = async () => {
    setIsLoggingOut(true);
    await logout();
    router.push("/login");
  };

  const handleLogout = async () => {
    if (await confirmLogout()) await signOutNow();
  };

  const handleChangePassword = async () => {
    const { value: newPassword } = await Swal.fire({
      title: "เปลี่ยนรหัสผ่าน",
      input: "password",
      inputLabel: "รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)",
      inputPlaceholder: "กรอกรหัสผ่านใหม่",
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--primary)",
      inputValidator: (value) => {
        if (!value || value.length < 6) {
          return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร!";
        }
      }
    });

    if (newPassword) {
      const result = await request("/api/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newPassword }),
      });

      if (result.ok) {
        Swal.fire("สำเร็จ!", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "success");
      } else {
        Swal.fire("เปลี่ยนรหัสผ่านไม่สำเร็จ", result.error, "error");
      }
    }
  };

  const handleConnectGoogle = async () => {
    if (teacherUser?.email) {
      const result = await Swal.fire({
        title: "การเชื่อมต่อบัญชีโซเชียล",
        text: `คุณเชื่อมต่อบัญชีด้วยอีเมล ${teacherUser.email} อยู่ในขณะนี้`,
        icon: "info",
        showCancelButton: true,
        confirmButtonText: "ยกเลิกการเชื่อมต่อ",
        cancelButtonText: "ปิด",
        confirmButtonColor: "var(--destructive)"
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
        html: `
          <div class="flex flex-col gap-3 mt-4 text-foreground text-left">
            <button id="link-google-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-primary hover:bg-primary/20 transition-colors font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span class="text-sm">เชื่อมต่อกับ Google</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-line-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-status-ok hover:bg-status-ok/20 transition-colors font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="#06C755">
                  <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/>
                </svg>
                <span class="text-sm">เชื่อมต่อกับ LINE</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-facebook-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-primary hover:bg-primary/20 transition-colors font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="#1877F2">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                <span class="text-sm">เชื่อมต่อกับ Facebook</span>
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

  // In combined mode the hidden exam field is always "0", so only the total counts.
  const isBlankRow = (row: ScoreRows[string] | undefined) =>
    !row || (row.midterm === "" && (isCombined || row.final === ""));

  const rowProblem = (studentId: string): string | null => {
    const row = rowScores[studentId];
    if (isBlankRow(row)) {
      return currentDrafts[studentId] ? "ช่องคะแนนว่าง หากต้องการลบคะแนนที่บันทึกไว้ให้กดปุ่ม “ลบ”" : null;
    }
    const midterm = parseScore(row.midterm);
    const final = isCombined ? null : parseScore(row.final);
    if (midterm === undefined || final === undefined) return "คะแนนต้องเป็นตัวเลข";
    const stored = findGrade(grades, studentId, enterSubject, enterTerm);
    return checkScores(
      { midterm, final },
      { midtermMax: currentMidtermMax, finalMax: currentFinalMax, combined: isCombined },
      stored ? { midterm: stored.midterm_score, final: stored.final_score } : undefined,
    );
  };

  const postGrade = (studentId: string, row: ScoreRows[string]) =>
    request<DBGrade>("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        student_id: studentId,
        subject: enterSubject.trim(),
        midterm_score: row.midterm === "" ? null : Number(row.midterm),
        final_score: isCombined || row.final === "" ? null : Number(row.final),
        term: enterTerm,
      }),
    });

  /** Saves each valid row and reports, by name, every one that was not saved. */
  const saveGradeRows = async (targets: DBStudent[]) => {
    const failed: { name: string; reason: string }[] = [];
    const succeeded: { studentId: string; row: ScoreRows[string]; grade: DBGrade }[] = [];
    if (gradeSavingRef.current) return { succeeded, failed, busy: true };
    gradeSavingRef.current = true;
    setGradeSaving(true);
    try {
      await Promise.all(targets.map(async s => {
        const problem = rowProblem(s.student_id);
        if (problem) {
          failed.push({ name: s.name, reason: problem });
          return;
        }
        const row = rowScores[s.student_id];
        const result = await postGrade(s.student_id, row);
        if (result.ok) succeeded.push({ studentId: s.student_id, row, grade: result.data });
        else failed.push({ name: s.name, reason: result.error });
      }));
      commitScores(
        succeeded.map(r => r.grade),
        Object.fromEntries(succeeded.map(r => [r.studentId, r.row])),
      );
    } finally {
      gradeSavingRef.current = false;
      setGradeSaving(false);
    }
    return { succeeded, failed, busy: false };
  };

  const showFailedRows = (savedTotal: number, failed: { name: string; reason: string }[]) => {
    const lines = failed.map(f => `${f.name}: ${f.reason}`);
    return Swal.fire({
      icon: "warning",
      title: savedTotal > 0 ? `บันทึกแล้ว ${savedTotal} คน ไม่สำเร็จ ${failed.length} คน` : `บันทึกไม่สำเร็จ ${failed.length} คน`,
      // Names come from the database, so they are set as text, never as HTML.
      didOpen: popup => {
        const list = document.createElement("ul");
        list.style.cssText = "max-height:40vh;overflow:auto;text-align:start;font-size:14px;line-height:1.8;padding:0 8px";
        lines.forEach(line => {
          const item = document.createElement("li");
          item.textContent = line;
          list.appendChild(item);
        });
        const container = popup.querySelector<HTMLElement>(".swal2-html-container");
        if (container) {
          container.style.display = "block";
          container.appendChild(list);
        }
      },
      confirmButtonText: "ตกลง",
      confirmButtonColor: "var(--primary)",
    });
  };

  // Success needs no acknowledgement; failures stay in a dialog.
  const toast = (title: string) =>
    void Swal.fire({ toast: true, position: "top", icon: "success", title, showConfirmButton: false, timer: 2000 });

  const handleDeleteGrade = async (id: string) => {
    const result = await Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "ข้อมูลคะแนนนี้จะถูกลบอย่างถาวร!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "var(--destructive)",
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
    });
    if (!result.isConfirmed || gradeSavingRef.current) return;

    const studentId = grades.find(g => g.id === id)?.student_id;
    gradeSavingRef.current = true;
    setGradeSaving(true);
    const deleted = await request(`/api/grades/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    gradeSavingRef.current = false;
    setGradeSaving(false);

    if (!deleted.ok) {
      Swal.fire("ลบไม่สำเร็จ", deleted.error, "error");
      return;
    }
    setGrades(prev => prev.filter(g => g.id !== id));
    if (studentId) {
      setScoreDrafts(prev => {
        const rows = { ...prev[draftKey] };
        delete rows[studentId];
        return { ...prev, [draftKey]: rows };
      });
    }
    toast("ลบคะแนนแล้ว");
  };

  const evalRecords = (evalRecordsBySubject[evalSubjectId] ?? []).filter(r => r.subject_id === evalSubjectId && r.term === enterTerm);
  const evalRecordsFailed = Boolean(evalSubjectId) && evalErrorSubject === evalSubjectId;
  const evalRecordsLoading = Boolean(evalSubjectId) && !evalRecordsBySubject[evalSubjectId] && !evalRecordsFailed;

  const evalKey = [evalSubjectId, evalClassroomId, enterTerm].join("|");
  const currentEvalDrafts = evalDrafts[evalKey] ?? {};

  // A draft only holds ratings that differ from what is saved.
  const handleSetEvalRating = (studentId: string, key: string, rating: number | null) => {
    const saved = evalRecords.find(r => r.student_id === studentId && `${r.category}:${r.topic_key}` === key)?.rating;
    setEvalDrafts(prev => {
      const room = { ...prev[evalKey] };
      const row = { ...room[studentId] };
      if (rating === null || rating === saved) delete row[key];
      else row[key] = rating;
      if (Object.keys(row).length > 0) room[studentId] = row;
      else delete room[studentId];
      return { ...prev, [evalKey]: room };
    });
  };

  const dropEvalDrafts = (studentIds: string[]) =>
    setEvalDrafts(prev => {
      const room = { ...prev[evalKey] };
      studentIds.forEach(id => delete room[id]);
      return { ...prev, [evalKey]: room };
    });

  /** Saves the drafts of these students and reports any that failed. */
  const saveEvaluations = async (list: DBStudent[]) => {
    if (!evalSubjectId || !token || evalSaving) return false;
    setEvalSaving(true);
    try {
      const succeeded: string[] = [];
      const failed: { name: string; reason: string }[] = [];
      for (const student of list) {
        const records = Object.entries(currentEvalDrafts[student.student_id] ?? {}).map(([key, rating]) => {
          const [category, topicKey] = key.split(/:(.+)/) as ["character" | "rwt", string];
          return { category, topicKey, rating };
        });
        if (records.length === 0) continue;
        const result = await request("/api/evaluations/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ studentId: student.student_id, subjectId: evalSubjectId, term: enterTerm, records }),
        });
        if (result.ok) succeeded.push(student.student_id);
        else failed.push({ name: student.name, reason: result.error });
      }
      // Reload first, so saved rows never flash back to their old values.
      if (succeeded.length > 0) await loadEvalRecords(evalSubjectId, token);
      dropEvalDrafts(succeeded);
      if (failed.length > 0) await showFailedRows(succeeded.length, failed);
      else toast(`บันทึกการประเมินแล้ว ${succeeded.length} คน`);
      return failed.length === 0;
    } finally {
      setEvalSaving(false);
    }
  };

  const handleCancelEvaluation = async (student: DBStudent) => {
    if (!evalSubjectId || !token) return;

    const result = await Swal.fire({
      title: "ยืนยันการยกเลิก?",
      text: `คุณต้องการยกเลิกการประเมินคุณลักษณะของ ${student.name} ในวิชานี้ประจำภาคเรียนนี้ใช่หรือไม่?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ใช่, ยกเลิกการประเมิน",
      cancelButtonText: "ปิด",
      confirmButtonColor: "var(--destructive)",
    });

    if (result.isConfirmed) {
      const deleted = await request(
        `/api/evaluations?studentId=${student.student_id}&subjectId=${evalSubjectId}&term=${encodeURIComponent(enterTerm)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      if (!deleted.ok) {
        Swal.fire("ยกเลิกการประเมินไม่สำเร็จ", deleted.error, "error");
        return;
      }
      await loadEvalRecords(evalSubjectId, token);
      dropEvalDrafts([student.student_id]);
      Swal.fire({ title: "ยกเลิกการประเมินสำเร็จ!", icon: "success", timer: 1200, showConfirmButton: false });
    }
  };

  const attendanceYear = enterTerm.split("/")[1] || "";
  const attendanceKey = [attendanceSubjectId, attendanceClassroomId, attendanceYear].join("|");
  const attendanceSelected = Boolean(attendanceSubjectId && attendanceClassroomId);
  const attendanceLoaded = Boolean(attendanceSaved[attendanceKey]);
  const attendanceFailed = attendanceSelected && attendanceErrorKey === attendanceKey;
  const attendanceRows: Record<string, AttendanceYearlyRow> = {
    ...attendanceSaved[attendanceKey],
    ...attendanceDrafts[attendanceKey],
  };

  useEffect(() => {
    if (!token || activeTab !== "attendance" || !attendanceSubjectId || !attendanceClassroomId) return;
    const key = [attendanceSubjectId, attendanceClassroomId, attendanceYear].join("|");
    request<{ total_weeks?: number; records?: AttendanceYearlyRow[] }>(
      `/api/attendance/yearly?subjectId=${attendanceSubjectId}&classroomId=${attendanceClassroomId}&academicYear=${encodeURIComponent(attendanceYear)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    ).then(result => {
      if (!result.ok || !Array.isArray(result.data.records)) {
        setAttendanceErrorKey(key);
        return;
      }
      const map: Record<string, AttendanceYearlyRow> = {};
      for (const row of result.data.records) map[row.student_id] = row;
      setAttendanceSaved(prev => ({ ...prev, [key]: map }));
      setAttendanceErrorKey("");
      setAttendanceTotalWeeks(Number(result.data.total_weeks ?? 0));
    });
  }, [attendanceSubjectId, attendanceClassroomId, attendanceYear, token, activeTab, attendanceReload]);

  const emptyAttendance = (studentId: string): AttendanceYearlyRow =>
    ({ student_id: studentId, present_days: 0, sick_leave_days: 0, personal_leave_days: 0 });
  const sameAttendance = (a: AttendanceYearlyRow, b: AttendanceYearlyRow) =>
    a.present_days === b.present_days && a.sick_leave_days === b.sick_leave_days && a.personal_leave_days === b.personal_leave_days;

  const handleSetAttendanceDays = (studentId: string, field: keyof Omit<AttendanceYearlyRow, "student_id">, value: string) => {
    const parsed = Math.max(0, Number.parseInt(value || "0", 10) || 0);
    const current = attendanceRows[studentId] ?? emptyAttendance(studentId);
    const otherDays = current.present_days + current.sick_leave_days + current.personal_leave_days - (current[field] || 0);
    const next = { ...current, [field]: attendanceTotalWeeks > 0 ? Math.min(parsed, Math.max(0, attendanceTotalWeeks - otherDays)) : parsed };
    const saved = attendanceSaved[attendanceKey]?.[studentId];
    // Without a saved row, a typed zero is real data; clearing the field is not.
    const untouched = saved
      ? sameAttendance(next, saved)
      : value === "" && sameAttendance(next, emptyAttendance(studentId));
    setAttendanceDrafts(prev => {
      const rows = { ...prev[attendanceKey] };
      if (untouched) delete rows[studentId];
      else rows[studentId] = next;
      return { ...prev, [attendanceKey]: rows };
    });
  };

  /** The request is all-or-nothing, so the result applies to every target. */
  const saveAttendance = async (targets: DBStudent[]): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!token || !attendanceSelected || !attendanceLoaded || attendanceFailed) {
      return { ok: false, error: "ยังโหลดข้อมูลเดิมไม่สำเร็จ จึงบันทึกไม่ได้" };
    }
    if (attendanceTotalWeeks <= 0) return { ok: false, error: "แอดมินต้องกำหนดจำนวนสัปดาห์ก่อนบันทึก" };
    const sent = targets.map(s => ({ ...(attendanceRows[s.student_id] ?? emptyAttendance(s.student_id)), student_id: s.student_id }));
    const over = targets.filter((_, i) => sent[i].present_days + sent[i].sick_leave_days + sent[i].personal_leave_days > attendanceTotalWeeks);
    if (over.length > 0) {
      return { ok: false, error: `จำนวนสัปดาห์รวมเกิน ${attendanceTotalWeeks}: ${over.map(s => s.name).join(", ")}` };
    }
    setAttendanceSaving(true);
    const result = await request("/api/attendance/yearly", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        subjectId: attendanceSubjectId,
        classroomId: attendanceClassroomId,
        academicYear: attendanceYear,
        records: sent.map(row => ({ studentId: row.student_id, presentDays: row.present_days, sickLeaveDays: row.sick_leave_days, personalLeaveDays: row.personal_leave_days })),
      }),
    });
    setAttendanceSaving(false);
    if (!result.ok) return { ok: false, error: result.error };
    setAttendanceSaved(prev => ({
      ...prev,
      [attendanceKey]: { ...prev[attendanceKey], ...Object.fromEntries(sent.map(row => [row.student_id, row])) },
    }));
    setAttendanceDrafts(prev => {
      const rows = { ...prev[attendanceKey] };
      sent.forEach(row => {
        if (rows[row.student_id] && sameAttendance(rows[row.student_id], row)) delete rows[row.student_id];
      });
      return { ...prev, [attendanceKey]: rows };
    });
    return { ok: true };
  };

  const handleSaveAllAttendance = async () => {
    if (attendanceSaving) return;
    const filled = attendanceClassroomStudents.filter(s => attendanceRows[s.student_id]);
    const skipped = attendanceClassroomStudents.length - filled.length;
    if (filled.length === 0) {
      Swal.fire({ icon: "info", title: "ยังไม่มีข้อมูลให้บันทึก", text: "กรอกจำนวนสัปดาห์อย่างน้อย 1 คนก่อน", confirmButtonColor: "var(--primary)" });
      return;
    }
    const result = await saveAttendance(filled);
    if (result.ok) {
      Swal.fire({
        title: "บันทึกสำเร็จ!",
        text: `บันทึก ${filled.length} คน${skipped > 0 ? ` · ยังไม่ได้กรอก ${skipped} คน จึงไม่ได้บันทึก` : ""}`,
        icon: "success",
        confirmButtonColor: "var(--primary)",
      });
    } else {
      Swal.fire({ icon: "error", title: "ไม่ได้บันทึกทั้งชั้น", text: result.error, confirmButtonColor: "var(--primary)" });
    }
  };

  const handleSaveAttendanceRow = async (student: DBStudent) => {
    if (attendanceSaving) return;
    if (!attendanceRows[student.student_id]) {
      Swal.fire({ icon: "info", title: "ยังไม่ได้กรอก", text: `กรอกจำนวนสัปดาห์ของ ${student.name} ก่อน หากขาดทั้งหมดให้ใส่ 0 ที่ช่องมาเรียน`, confirmButtonColor: "var(--primary)" });
      return;
    }
    const result = await saveAttendance([student]);
    if (result.ok) {
      Swal.fire({ title: "บันทึกสำเร็จ", text: `บันทึกข้อมูล ${student.name} เรียบร้อยแล้ว`, icon: "success", timer: 1200, showConfirmButton: false });
    } else {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: `${student.name}: ${result.error}`, confirmButtonColor: "var(--primary)" });
    }
  };

  /*const handleCancelAttendance = async () => {
    if (!attendanceSubjectId || !attendanceClassroomId || !attendanceDate || !token) return;

    const result = await Swal.fire({
      title: "ยืนยันการยกเลิก?",
      text: `คุณต้องการยกเลิกการเช็คชื่อของชั้นเรียนนี้ในวันที่ ${attendanceDate} ใช่หรือไม่? ประวัติการเช็คชื่อทั้งหมดของวันนี้จะถูกลบออก`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ใช่, ยกเลิกการเช็คชื่อ",
      cancelButtonText: "ปิด",
      confirmButtonColor: "var(--destructive)",
    });

    if (result.isConfirmed) {
      setAttendanceSaving(true);
      try {
        const res = await fetch(
          `/api/attendance?subjectId=${attendanceSubjectId}&classroomId=${attendanceClassroomId}&date=${attendanceDate}`,
          { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) {
          Swal.fire("ข้อผิดพลาด", "ไม่สามารถยกเลิกการเช็คชื่อได้", "error");
          return;
        }
        setAttendanceStatusMap({});
        Swal.fire({ title: "ยกเลิกการเช็คชื่อสำเร็จ!", icon: "success", timer: 1200, showConfirmButton: false });
      } catch (err) {
        console.error(err);
        Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการยกเลิกการเช็คชื่อ", "error");
      } finally {
        setAttendanceSaving(false);
      }
    }
  };*/

  const applyDisplayMode = async (mode: "separate" | "combined") => {
    if (!currentSubjectObj) return;
    const result = await request(`/api/subjects/${currentSubjectObj.id}/display-mode`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score_display_mode: mode }),
    });
    if (!result.ok) {
      Swal.fire({ icon: "error", title: "เปลี่ยนรูปแบบคะแนนไม่สำเร็จ", text: result.error, confirmButtonColor: "var(--primary)" });
      return;
    }
    setSubjectsList(prev => prev.map(s => s.id === currentSubjectObj.id ? { ...s, score_display_mode: mode } : s));
  };

  // Drafts belong to one display mode, so they are resolved before switching.
  const handleChangeDisplayMode = (mode: "separate" | "combined") => {
    if (mode === currentDisplayMode) return;
    guardUnsaved(() => void applyDisplayMode(mode));
  };

  const calculateGPAForStudent = (studentId: string, termSettingId?: number) => {
    const targetSettingId = termSettingId ?? activeSettingId;
    const targetTermInfo = otherTermSettings.find(s => s.id === targetSettingId);
    const targetTerm = targetSettingId === activeSettingId
      ? enterTerm
      : targetTermInfo
        ? `${targetTermInfo.term}/${targetTermInfo.academic_year}`
        : undefined;
    const isSelectedHomeroomTerm = homeroomTermData?.settingId === targetSettingId;
    const gradeSource = isSelectedHomeroomTerm ? homeroomTermData.grades : grades;
    const subjectSource = isSelectedHomeroomTerm ? homeroomTermData.subjects : subjectsList;
    const sg = gradesOfStudent(gradeSource, studentId).filter(g => {
      const subject = subjectSource.find(s =>
        s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() &&
        s.setting_id === targetSettingId
      );
      return subject && (!targetTerm || g.term === targetTerm) &&
        getScoreState(g, subject) === "complete";
    });
    const { gpa } = summarizeScores(
      sg.map(g => ({
        grade: g,
        subject: subjectSource.find(s =>
          s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() &&
          s.setting_id === targetSettingId
        ),
      })),
      { midterm: midtermMax, final: finalMax },
      { includeActivities: false },
    );
    return gpa === null ? null : gpa.toFixed(2);
  };

  const currentMidtermMax = currentSubjectObj?.midterm_max_score != null ? Number(currentSubjectObj.midterm_max_score) : midtermMax;
  const currentFinalMax = currentSubjectObj?.final_max_score != null ? Number(currentSubjectObj.final_max_score) : finalMax;
  const statusStudents = students.filter(s => s.classroom_id === statusClassroom);
  const displayedHomeroomClass = homeroomTermData?.classroom ?? homeroomClass;
  const displayedHomeroomStudents = (homeroomTermData?.students ?? students)
    .filter(s => s.classroom_id === displayedHomeroomClass?.id);
  const displayedHomeroomGrades = homeroomTermData?.grades ?? grades;
  const displayedHomeroomSubjects = homeroomTermData?.subjects ?? subjectsList;
  const homeroomStudents = students.filter(s => s.classroom_id === homeroomClass?.id);

  const savedCount = currentClassroomStudents.filter(s => getScoreState(
    findGrade(grades, s.student_id, enterSubject, enterTerm),
    currentSubjectObj,
  ) === "complete").length;


  const evalActiveTopics = evalTopics.filter(t => t.is_active).sort((a, b) => a.sort_order - b.sort_order);
  const evalClassroomStudents = students.filter(s => s.classroom_id === evalClassroomId);
  const isEvalTermActive = isEvaluationTermOpen(enterTerm.split("/")[0]);
  const isEvalActive = isGradingActive && isEvalTermActive;

  const attendanceClassroomOptions = pickRooms;
  const attendanceClassroomStudents = students.filter(s => s.classroom_id === attendanceClassroomId);

  const roomProgress = (classroomId: string) => {
    const roomStudents = students.filter(s => s.classroom_id === classroomId);
    const complete = roomStudents.filter(s => getScoreState(
      findGrade(grades, s.student_id, enterSubject, enterTerm),
      pickedSubject,
    ) === "complete").length;
    return `กรอกครบ ${complete}/${roomStudents.length}`;
  };

  // A draft only exists for a row that differs from what is saved. Every way out
  // of a view goes through the guard, so drafts always belong to the open view.
  const gradeDraftStudents = activeTab === "enter" && enterSubject && enterClassroom
    ? currentClassroomStudents.filter(s => currentDrafts[s.student_id])
    : [];
  const attendanceDraftStudents = activeTab === "attendance" && attendanceSelected
    ? attendanceClassroomStudents.filter(s => attendanceDrafts[attendanceKey]?.[s.student_id])
    : [];
  const evalDraftStudents = activeTab === "evaluate"
    ? evalClassroomStudents.filter(s => currentEvalDrafts[s.student_id])
    : [];
  const unsavedCount = gradeDraftStudents.length + attendanceDraftStudents.length + evalDraftStudents.length;
  const hasUnsavedChanges = unsavedCount > 0;

  const saveDrafts = async () => {
    if (evalDraftStudents.length > 0) return saveEvaluations(evalDraftStudents);
    if (gradeDraftStudents.length > 0) {
      const { succeeded, failed, busy } = await saveGradeRows(gradeDraftStudents);
      if (failed.length > 0) await showFailedRows(succeeded.length, failed);
      else if (!busy) toast(`บันทึกคะแนนแล้ว ${succeeded.length} คน`);
      return !busy && failed.length === 0;
    }
    const result = await saveAttendance(attendanceDraftStudents);
    if (!result.ok) await Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: result.error, confirmButtonColor: "var(--primary)" });
    return result.ok;
  };

  const discardDrafts = () => {
    if (evalDraftStudents.length > 0) dropEvalDrafts(evalDraftStudents.map(s => s.student_id));
    if (gradeDraftStudents.length > 0) setScoreDrafts(prev => ({ ...prev, [draftKey]: {} }));
    if (attendanceDraftStudents.length > 0) setAttendanceDrafts(prev => ({ ...prev, [attendanceKey]: {} }));
  };

  const handleSaveAllEvaluations = async () => {
    const cells = evalDraftStudents.flatMap(s =>
      Object.keys(currentEvalDrafts[s.student_id]).map(key => ({ studentId: s.student_id, key })));
    const overwritten = cells.filter(c =>
      evalRecords.some(r => r.student_id === c.studentId && `${r.category}:${r.topic_key}` === c.key)).length;
    const answer = await Swal.fire({
      icon: "question",
      title: `บันทึกการประเมิน ${evalDraftStudents.length} คน?`,
      text: `รวม ${cells.length} ช่อง${overwritten > 0 ? ` ในจำนวนนี้เปลี่ยนค่าที่บันทึกไว้แล้ว ${overwritten} ช่อง` : ""}`,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "กลับไปตรวจ",
      confirmButtonColor: "var(--primary)",
    });
    if (answer.isConfirmed) await saveEvaluations(evalDraftStudents);
  };

  /** Runs "proceed" once unsaved work has been saved or deliberately dropped. */
  const guardUnsaved = async (proceed: () => void) => {
    if (!hasUnsavedChanges) {
      proceed();
      return;
    }
    const canSave = evalDraftStudents.length > 0 ? isEvalActive : isGradingActive || gradeDraftStudents.length === 0;
    const answer = await Swal.fire({
      icon: "warning",
      title: gradeDraftStudents.length > 0 ? "ยังไม่ได้บันทึกคะแนน"
        : evalDraftStudents.length > 0 ? "ยังไม่ได้บันทึกการประเมิน"
        : "ยังไม่ได้บันทึกการเช็คชื่อ",
      text: `มีการแก้ไขของนักเรียน ${unsavedCount} คนที่ยังไม่ได้บันทึก`,
      showConfirmButton: canSave,
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      denyButtonText: "ทิ้งการแก้ไข",
      cancelButtonText: "อยู่ต่อ",
      confirmButtonColor: "var(--primary)",
    });
    if (answer.isConfirmed) {
      if (await saveDrafts()) proceed();
    } else if (answer.isDenied) {
      discardDrafts();
      proceed();
    }
  };

  const handleTabChange = (tab: Tab) => {
    if (tab === activeTab) return;
    guardUnsaved(() => setActiveTab(tab));
  };

  const handleNavigate = (path: string) => {
    guardUnsaved(() => router.push(path));
  };

  // The popstate listener stays registered, so it reads the latest guard here.
  const guardRef = useRef(guardUnsaved);
  useEffect(() => {
    guardRef.current = guardUnsaved;
  });

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    leavingRef.current = false;

    const pushGuard = () => window.history.pushState({ gradeGuard: true }, "", window.location.href);
    const handlePopState = () => {
      if (leavingRef.current) return;
      pushGuard();
      void guardRef.current(() => {
        leavingRef.current = true;
        // Skip the guard entry and the page's own entry.
        window.history.go(-2);
      });
    };

    if (!window.history.state?.gradeGuard) pushGuard();
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [hasUnsavedChanges]);

  // Closing or reloading the tab can only be met with the browser's own prompt.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const rowErrors: Record<string, string> = {};
  currentClassroomStudents.forEach(s => {
    if (!currentDrafts[s.student_id]) return;
    const problem = rowProblem(s.student_id);
    if (problem) rowErrors[s.student_id] = problem;
  });

  if (isLoggingOut) return <LoadingScreen title="กำลังออกจากระบบ..." subtitle="ขอบคุณที่ใช้งานระบบ" />;
  if (!isClient || loading || !teacherUser || initialDataLoading) return <SkeletonTeacherPortal />;
  if (loadError) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 bg-background text-foreground">
        <div className="w-full max-w-md">
          <LoadError
            title="โหลดข้อมูลไม่สำเร็จ"
            detail={`${loadError} ระบบจึงยังไม่เปิดให้กรอกหรือบันทึก ข้อมูลเดิมไม่ได้หายไป`}
            onRetry={() => setReloadKey(key => key + 1)}
          />
        </div>
        <button type="button" onClick={handleLogout} className="min-h-11 px-4 text-sm font-semibold text-muted-foreground hover:text-foreground cursor-pointer">
          ออกจากระบบ
        </button>
      </main>
    );
  }

  const myScheduleEntries = scheduleEntries.filter(e => {
    if (e.teacher_id) return e.teacher_id === teacherUser?.id;
    const subj = subjectsList.find(s => s.id === e.subject_id && s.setting_id === activeSettingId);
    return subj?.teacher_id === teacherUser.id || Boolean(subj?.teacher_ids?.includes(teacherUser.id));
  });

  const scoredActivitySubjects = subjectsList.filter(s =>
    s.subject_type === "activity" &&
    s.setting_id === activeSettingId &&
    (Number(s.midterm_max_score) + Number(s.final_max_score)) > 0
  );
  const useCombinedActivity = scoredActivitySubjects.length >= 2;

  const getCombinedActivityResult = (studentId: string, termStr: string) => {
    if (!useCombinedActivity) return null;
    const classroomId = students.find(s => s.student_id === studentId)?.classroom_id ?? "";
    const own = scoredActivitySubjects
      .map(sub => ({ sub, grade: findGrade(grades, studentId, sub.name, termStr) }))
      .filter(({ sub, grade }) =>
        !sub.score_disabled_classroom_ids?.includes(classroomId) && (!!grade || !!sub.classroom_ids?.includes(classroomId)));
    let totalScore = 0;
    let totalMax = 0;
    let scored = false;
    let pending = false;
    own.forEach(({ sub, grade }) => {
      totalMax += (Number(sub.midterm_max_score) || 0) + (Number(sub.final_max_score) || 0);
      if (grade) totalScore += (grade.midterm_score ?? 0) + (grade.final_score ?? 0);
      const state = getScoreState(grade, sub);
      if (state !== "empty") scored = true;
      if (state !== "complete") pending = true;
    });
    if (totalMax === 0 || !scored) return null;
    const percent = (totalScore / totalMax) * 100;
    // Same rule as the student portal: no verdict until every activity is scored.
    if (pending) {
      return {
        pending: true, totalScore, totalMax, percent, pass: false,
        label: "รอคะแนน",
        color: "bg-muted text-muted-foreground border-border",
      };
    }
    return {
      totalScore, totalMax, percent,
      pass: percent >= 50,
      label: percent >= 50 ? "ผ่าน" : "ไม่ผ่าน",
      color: percent >= 50
        ? "bg-status-ok-soft text-status-ok border-status-ok/30"
        : "bg-status-danger-soft text-status-danger border-status-danger/30",
    };
  };

  const handleExportTeacherSchedule = () => {
    if (!schedulePeriods.length || !myScheduleEntries.length) return;
    const teacherName = escapeHtml(teacherUser?.username || "ครู");
    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const thBase = "padding:5px 8px;background:#1e293b;color:#f8fafc;font-size:10px;font-weight:700;text-align:center;border:1px solid #334155;";
    const periodHeader = `<th style="${thBase}text-align:left;min-width:80px;">คาบ</th>`;
    const dayHeaders = ACTIVE_DAYS.map(d => `<th style="${thBase}min-width:100px;">วัน${d.label}</th>`).join("");
    const rows = schedulePeriods.map(p => {
      const pCell = `<td style="padding:5px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle;">
        ${p.label ? `<div style="font-size:9px;color:#d97706;font-weight:700;">${escapeHtml(p.label)}</div>` : ""}
        <div style="color:#374151;">คาบ ${escapeHtml(p.period_no)}</div>
        <div style="font-size:9px;color:#94a3b8;font-weight:400;">${escapeHtml(p.start_time)}–${escapeHtml(p.end_time)}</div>
      </td>`;
      if (p.is_break) {
        return `<tr>${pCell}<td colspan="${ACTIVE_DAYS.length}" style="padding:5px;text-align:center;background:#f1f5f9;border:1px solid #e2e8f0;color:#94a3b8;font-size:10px;">${escapeHtml(p.label || "พักเบรก")}</td></tr>`;
      }
      const cells = ACTIVE_DAYS.map(d => {
        const entries = myScheduleEntries.filter(e => Number(e.day_of_week) === d.value && e.period_id === p.id);
        if (!entries.length) return `<td style="border:1px solid #f1f5f9;min-width:100px;"></td>`;
        return `<td style="padding:5px 6px;border:1px solid #bfdbfe;background:#eff6ff;text-align:center;vertical-align:middle;">
          ${entries.map(e => `<div style="margin-bottom:2px;">
            <div style="font-size:11px;font-weight:700;color:#1e40af;">${escapeHtml(e.subject_name)}</div>
            <div style="font-size:9px;color:#3b82f6;">ห้อง ${escapeHtml(e.classroom_name)}</div>
          </div>`).join("")}
        </td>`;
      }).join("");
      return `<tr>${pCell}${cells}</tr>`;
    }).join("");
    const html = `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>ตารางสอน · ${teacherName}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:'Amiri','Cairo','Noto Naskh Arabic','Inter','Sarabun',ui-sans-serif,system-ui,sans-serif;background:#fff;color:#1e293b;padding:20px;}
  h1{font-size:18px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:12px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;right:12px;padding:8px 18px;background:#0d4a3a;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);}
  @media print{.print-btn{display:none;} @page{margin:1cm;size:A4 landscape;}}
</style>
</head><body>
<button class="print-btn" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>พิมพ์ / บันทึก PDF</button>
<h1>ตารางสอน · ${teacherName}</h1>
<div class="meta">เทอม ${escapeHtml(enterTerm)} · ออกรายงาน ณ ${dateStr}</div>
<table style="width:100%;border-collapse:collapse;font-family:inherit;">
  <thead><tr>${periodHeader}${dayHeaders}</tr></thead>
  <tbody>${rows}</tbody>
</table>
</body></html>`;
    const win = window.open("", "_blank");
    if (win) { win.document.write(html); win.document.close(); }
  };

  const handlePrintClassStudentList = () => {
    if (!enterSubject || !enterClassroom) return;
    const classroomName = classrooms.find(c => c.id === enterClassroom)?.name || "";
    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const sortedStudents = currentClassroomStudents
      .slice()
      .sort((a, b) => (a.student_number || 0) - (b.student_number || 0) || a.name.localeCompare(b.name, "th"));

    const thStyle = "padding:8px 12px;background:#0f172a;color:#f8fafc;font-size:14px;font-weight:700;text-align:center;border:1px solid #334155;";
    const tdStyle = "padding:8px 12px;border:1px solid #e2e8f0;text-align:center;";
    const tdLabelStyle = "padding:8px 12px;border:1px solid #e2e8f0;text-align:left;background:#f8fafc;font-weight:600;";

    const rows = sortedStudents.map((s, i) => `
      <tr>
        <td style="${tdStyle}">${escapeHtml(s.student_number || i + 1)}</td>
        <td style="${tdStyle}">${escapeHtml(s.student_id)}</td>
        <td style="${tdLabelStyle}">${escapeHtml(s.name)}</td>
      </tr>
    `).join("");

    const html = `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>รายชื่อนักเรียน · ${escapeHtml(enterSubject)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Sans+Arabic:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:'Amiri','Cairo','Noto Naskh Arabic','Noto Sans Arabic','Inter','Sarabun',ui-sans-serif,system-ui,sans-serif;background:#fff;color:#1e293b;padding:20px;font-size:14px;}
  h1{font-size:22px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:14px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;right:12px;padding:8px 18px;background:#0d4a3a;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);z-index:100;}
  @media print{.print-btn{display:none;} @page{margin:1cm;size:A4 portrait;}}
</style>
</head><body>
<button class="print-btn" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>พิมพ์ / บันทึก PDF</button>
<h1>รายชื่อนักเรียน · ${escapeHtml(enterSubject)}</h1>
<div class="meta">ห้อง ${escapeHtml(classroomName)} · เทอม ${escapeHtml(enterTerm)} · ออกรายงาน ณ ${dateStr}</div>
<table style="width:100%;border-collapse:collapse;">
  <thead><tr>
    <th style="${thStyle}min-width:60px;">เลขที่</th>
    <th style="${thStyle}min-width:100px;">รหัสนักเรียน</th>
    <th style="${thStyle}">ชื่อ-สกุล</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div style="padding:8px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-top:none;text-align:right;font-size:14px;font-weight:600;color:#0f172a;">
  ทั้งหมด: <span style="color:#4f46e5;">${sortedStudents.length}</span> คน
</div>
</body></html>`;

    const win = window.open("", "_blank");
    if (win) { win.document.write(html); win.document.close(); }
  };

  const handleExportClassStudentListExcel = async () => {
    if (!enterSubject || !enterClassroom) return;
    const classroomName = classrooms.find(c => c.id === enterClassroom)?.name || "";
    const sortedStudents = currentClassroomStudents
      .slice()
      .sort((a, b) => (a.student_number || 0) - (b.student_number || 0) || a.name.localeCompare(b.name, "th"));

    const rows = sortedStudents.map((s, i) => ({
      "เลขที่": s.student_number || i + 1,
      "รหัสนักเรียน": s.student_id,
      "ชื่อ-สกุล": s.name,
      "ชั้นเรียน": classroomName,
    }));

    // Loaded on demand: the spreadsheet library is large and most visits never export.
    let XLSX: typeof import("xlsx");
    try {
      XLSX = await import("xlsx");
    } catch (error) {
      console.error(error);
      Swal.fire("ส่งออกไม่สำเร็จ", "โหลดตัวสร้างไฟล์ Excel ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง", "error");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 8 }, { wch: 16 }, { wch: 32 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    const sheetName = enterSubject.replace(/[\\/*?:[\]]/g, "").slice(0, 31) || "รายชื่อนักเรียน";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `รายชื่อนักเรียน_${enterSubject}_${classroomName}.xlsx`);
  };

  return (
    <div className="min-h-screen flex flex-col relative bg-background text-foreground">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:border focus:border-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold">
        ข้ามไปเนื้อหาหลัก
      </a>

      <Header
        teacherName={teacherUser?.username || "ครู"}
        homeroomClassName={homeroomClass?.name || null}
        isGradingActive={isGradingActive}
        term={enterTerm}
        userEmail={teacherUser?.email}
        onConnectGoogle={handleConnectGoogle}
        onChangePassword={handleChangePassword}
        // The unsaved-work dialog already asks, so it replaces the logout question.
        onLogout={() => void (hasUnsavedChanges ? guardUnsaved(signOutNow) : handleLogout())}
        onNavigate={handleNavigate}
        schoolId={teacherUser?.school_id}
        isCoAdmin={Boolean(teacherUser?.is_co_admin)}
      />

      <TabNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onTabChange={handleTabChange}
        enterBadge={enterSubject && enterClassroom && gradeSubjects.some(s => s.id === pickedSubject?.id && s.classroom_ids?.includes(enterClassroom)) ? `${savedCount}/${currentClassroomStudents.length}` : undefined}
        homeroomBadge={homeroomClass ? homeroomStudents.length : undefined}
        isClerical={teacherUser?.is_clerical}
      />

      {/* ===== MAIN CONTENT ===== */}
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 pt-6 pb-6 md:pb-24 scroll-mt-32 outline-none">
        {/* The news page brings its own visible heading. */}
        {activeTab !== "news" && (
          <h1 className="sr-only">{NAV_TABS.find(t => t.key === activeTab)?.label ?? "หนังสือรับ-ส่ง"}</h1>
        )}
        {activeTab === "schedule" && scheduleError && (
          <div className="mb-5">
            <LoadError title="โหลดตารางสอนไม่สำเร็จ" onRetry={() => setScheduleReload(n => n + 1)} />
          </div>
        )}

        {(activeTab === "homeroom" || activeTab === "yearly-average") && combinedError && (
          <div className="mb-5">
            <LoadError title="โหลดรายการภาคเรียนไม่สำเร็จ" onRetry={() => setScheduleReload(n => n + 1)} />
          </div>
        )}

        {activeTab === "dashboard" && (
          <div className="space-y-10">
            <DashboardTab
              isGradingActive={isGradingActive}
              settingsStartDate={settingsStartDate}
              settingsEndDate={settingsEndDate}
              mySubjects={mySubjects}
              students={students}
              classrooms={classrooms}
              grades={grades}
              term={enterTerm}
              myScheduleEntries={myScheduleEntries}
              scheduleFailed={scheduleError}
              onRetrySchedule={() => setScheduleReload(n => n + 1)}
              setActiveTab={setActiveTab}
              onOpenClass={(tab, subjectId, classroomId) => {
                rememberPick(subjectId, classroomId);
                setActiveTab(tab);
              }}
            />
            <CalendarTimeline
              schoolId={teacherUser?.school_id}
              academicYear={enterTerm.split("/")[1]}
              userRole="teacher"
            />
          </div>
        )}

        {isPickView && (
          <div className="mb-5">
            <SubjectClassroomPicker
              subjects={pickSubjects}
              classrooms={pickRooms}
              subjectId={pickedSubject?.id ?? ""}
              classroomId={pickedClassroomId}
              onSelectSubject={id => guardUnsaved(() => rememberPick(id, pick.classroomId))}
              onSelectClassroom={id => guardUnsaved(() => rememberPick(pick.subjectId, id))}
              classroomNote={isGradeView ? roomProgress : undefined}
            />
          </div>
        )}

        {activeTab === "history" && (
          <PastScoresTab
            token={token}
            teacherId={teacherId}
            isAdmin={teacherRole === "admin"}
            activeSettingId={activeSettingId}
            schoolId={teacherUser?.school_id}
          />
        )}

        {activeTab === "enter" && (
          <EnterGradesTab
            isGradingActive={isGradingActive}
            settingsStartDate={settingsStartDate}
            settingsEndDate={settingsEndDate}
            enterSubject={enterSubject}
            enterClassroom={enterClassroom}
            enterTerm={enterTerm}
            grades={grades}
            classrooms={classrooms}
            currentSubjectObj={currentSubjectObj}
            currentSubjectType={currentSubjectType}
            currentDisplayMode={currentDisplayMode}
            currentMidtermMax={currentMidtermMax}
            currentFinalMax={currentFinalMax}
            isCombined={isCombined}
            onChangeDisplayMode={handleChangeDisplayMode}
            currentClassroomStudents={currentClassroomStudents}
            saving={gradeSaving}
            rowErrors={rowErrors}
            savedCount={savedCount}
            onSave={() => void saveDrafts()}
            drafts={currentDrafts}
            onPrintStudentList={handlePrintClassStudentList}
            onExportStudentListExcel={handleExportClassStudentListExcel}
            useCombinedActivity={useCombinedActivity}
            scoredActivitySubjects={scoredActivitySubjects}
            getCombinedActivityResult={getCombinedActivityResult}
            rowScores={rowScores}
            setRowScores={setRowScores}
            onDeleteGrade={handleDeleteGrade}
          />
        )}

        {activeTab === "status" && (
          <StatusTab
            mySubjects={gradeSubjects}
            statusSubject={statusSubject}
            statusClassroom={statusClassroom}
            classrooms={classrooms}
            statusStudents={statusStudents}
            statusTerm={statusTerm}
            grades={grades}
          />
        )}

        {activeTab === "homeroom" && (
          <HomeroomTab
            homeroomClass={displayedHomeroomClass}
            homeroomStudents={displayedHomeroomStudents}
            grades={displayedHomeroomGrades}
            calculateGPAForStudent={calculateGPAForStudent}
            subjectsList={displayedHomeroomSubjects}
            currentTerm={enterTerm}
            midtermMax={midtermMax}
            finalMax={finalMax}
            otherTermSettings={otherTermSettings}
            rankingTermSettingId={rankingTermSettingId}
            setRankingTermSettingId={setRankingTermSettingId}
            activeSettingId={activeSettingId}
            rankingsLoaded={rankingsLoaded}
            rankingsData={rankingsData}
            onRetryRankings={handleRetryRankings}
            rankingsError={rankingsError}
            termDataLoading={Boolean(rankingTermSettingId && rankingTermSettingId !== activeSettingId && homeroomTermData?.settingId !== rankingTermSettingId)}
            termDataError={Boolean(homeroomTermData?.failed && homeroomTermData.settingId === (rankingTermSettingId || activeSettingId))}
            onRetryTermData={() => setTermReload(n => n + 1)}
          />
        )}

        {activeTab === "yearly-average" && !combinedError && combinedRankError && (
          <LoadError title="โหลดคะแนนเฉลี่ยรวมไม่สำเร็จ" onRetry={() => setCombinedRankReload(n => n + 1)} />
        )}

        {activeTab === "yearly-average" && !combinedError && !combinedRankError && (
          <YearlyAverageTab
            homeroomClass={homeroomClass}
            combinedAvailable={combinedAvailable}
            rankingsCombinedLoaded={rankingsCombinedLoaded}
            rankingsCombinedData={rankingsCombinedData}
          />
        )}

        {activeTab === "schedule" && !scheduleError && (
          <ScheduleTab
            schedulePeriods={schedulePeriods}
            myScheduleEntries={myScheduleEntries}
            activeDays={ACTIVE_DAYS}
            onExport={handleExportTeacherSchedule}
          />
        )}

        {activeTab === "evaluate" && (evalTopicsError || evalRecordsFailed) && (
          <LoadError
            title="โหลดข้อมูลการประเมินไม่สำเร็จ"
            detail="ยังประเมินไม่ได้จนกว่าจะโหลดผลเดิมสำเร็จ"
            onRetry={() => {
              setEvalTopicsReload(n => n + 1);
              if (evalSubjectId && token) void loadEvalRecords(evalSubjectId, token);
            }}
          />
        )}

        {activeTab === "evaluate" && !evalTopicsError && !evalRecordsFailed && (
          <EvaluateTab
            isEvalActive={isEvalActive}
            isGradingActive={isGradingActive}
            isEvalTermActive={isEvalTermActive}
            settingsStartDate={settingsStartDate}
            settingsEndDate={settingsEndDate}
            evalSubjectId={evalSubjectId}
            evalClassroomId={evalClassroomId}
            evalClassroomStudents={evalClassroomStudents}
            evalActiveTopics={evalActiveTopics}
            evalRecords={evalRecords}
            evalRecordsLoading={evalRecordsLoading}
            drafts={currentEvalDrafts}
            saving={evalSaving}
            onSetRating={handleSetEvalRating}
            onSaveStudent={student => saveEvaluations([student])}
            onSaveAll={() => void handleSaveAllEvaluations()}
            onDiscardAll={() => dropEvalDrafts(evalDraftStudents.map(s => s.student_id))}
            onCancelEvaluation={handleCancelEvaluation}
          />
        )}

        {activeTab === "attendance" && attendanceFailed && (
          <LoadError
            title="โหลดข้อมูลการเช็คชื่อไม่สำเร็จ"
            detail="ระบบล็อกการบันทึกไว้ เพื่อไม่ให้ข้อมูลเดิมถูกเขียนทับ"
            onRetry={() => setAttendanceReload(n => n + 1)}
          />
        )}

        {activeTab === "attendance" && !attendanceFailed && (
          <AttendanceTab
            mySubjects={mySubjects}
            attendanceSubjectId={attendanceSubjectId}
            attendanceClassroomId={attendanceClassroomId}
            attendanceClassroomOptions={attendanceClassroomOptions}
            attendanceClassroomStudents={attendanceClassroomStudents}
            attendanceRows={attendanceRows}
            totalWeeks={attendanceTotalWeeks}
            onSetDays={handleSetAttendanceDays}
            attendanceLoading={attendanceSelected && !attendanceLoaded}
            attendanceSaving={attendanceSaving}
            onSaveAll={handleSaveAllAttendance}
            onSaveRow={handleSaveAttendanceRow}
          />
        )}

        {activeTab === "books" && <CorrespondenceTab />}

        {activeTab === "news" && <NewsTab />}

      </main>

      {teacherUser && <ChatWidget userId={teacherUser.id} userRole="teacher" mobileDockId="chat-dock" />}
    </div>
  );
}
