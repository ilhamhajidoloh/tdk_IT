"use client";

import { useEffect, useState } from "react";
import { Shield, ExternalLink } from "lucide-react";
import { useAuth } from "../lib/useAuth";
import ChatWidget from "../components/ChatWidget";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import {
  type DBStudent,
  type DBGrade,
  type DBClassroom,
  type DBSubject,
  type SchedulePeriod,
  type ScheduleEntry,
  type RowScore,
  type Tab,
  type EvaluationTopic,
  type EvaluationRecord,
  type AttendanceYearlyRow,
  ALL_DAYS,
} from "./components/types";
import { isEvaluationTermOpen } from "../lib/evaluation";
import LoadingScreen from "./components/LoadingScreen";
import SkeletonTeacherPortal from "./components/SkeletonTeacherPortal";
import Header from "./components/Header";
import TabNav from "./components/TabNav";
import EnterGradesTab from "./components/tabs/EnterGradesTab";
import StatusTab from "./components/tabs/StatusTab";
import HomeroomTab from "./components/tabs/HomeroomTab";
import YearlyAverageTab from "./components/tabs/YearlyAverageTab";
import ScheduleTab from "./components/tabs/ScheduleTab";
import EvaluateTab from "./components/tabs/EvaluateTab";
import EvaluateStudentModal from "./components/modals/EvaluateStudentModal";
import AttendanceTab from "./components/tabs/AttendanceTab";
import DashboardTab from "./components/tabs/DashboardTab";
import CorrespondenceTab from "../components/CorrespondenceTab";
import NewsTab from "./components/tabs/NewsTab";
import CalendarTimeline from "../components/CalendarTimeline";

export default function TeacherPortal() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [students, setStudents] = useState<DBStudent[]>([]);
  const [grades, setGrades] = useState<DBGrade[]>([]);
  const [classrooms, setClassrooms] = useState<DBClassroom[]>([]);
  const [subjectsList, setSubjectsList] = useState<DBSubject[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [activeSettingId, setActiveSettingId] = useState<number | null>(null);
  const [scheduleDaysConfig, setScheduleDaysConfig] = useState<number[]>([1, 2, 3, 4, 5]);
  const router = useRouter();

  const { user: teacherUser, loading, logout, token, update } = useAuth();
  const [homeroomClass, setHomeroomClass] = useState<DBClassroom | null>(null);
  // Keep a separate data set for the Homeroom tab. The portal's main data set is
  // intentionally limited to the current term, while this tab can show past terms.
  const [homeroomTermData, setHomeroomTermData] = useState<{
    settingId: number;
    classroom: DBClassroom | null;
    students: DBStudent[];
    grades: DBGrade[];
    subjects: DBSubject[];
  } | null>(null);

  const [rankingsData, setRankingsData] = useState<{
    student_id: string; student_name: string; student_number: number | null;
    classroom_id: string; classroom_name: string; total_score: number; max_possible: number;
    percentage: number; gpa: number; subject_count: number;
    school_rank: number; classroom_rank: number; school_total: number; classroom_total: number;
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

  const [enterClassroom, setEnterClassroom] = useState("");
  const [enterSubject, setEnterSubject] = useState("");
  const [enterTerm, setEnterTerm] = useState("1/2568");
  const [rowScores, setRowScores] = useState<Record<string, RowScore>>({});

  const [statusClassroom, setStatusClassroom] = useState("");
  const [statusSubject, setStatusSubject] = useState("");
  const [statusTerm, setStatusTerm] = useState("1/2568");

  const [schedulePeriods, setSchedulePeriods] = useState<SchedulePeriod[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);

  // Evaluations State (คุณลักษณะอันพึงประสงค์ / อ่าน คิดวิเคราะห์ เขียน)
  const [evalTopics, setEvalTopics] = useState<EvaluationTopic[]>([]);
  const [evalSubjectId, setEvalSubjectId] = useState("");
  const [evalClassroomId, setEvalClassroomId] = useState("");
  const [evalRecords, setEvalRecords] = useState<EvaluationRecord[]>([]);
  const [evalRecordsLoading, setEvalRecordsLoading] = useState(false);
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [evalModalStudent, setEvalModalStudent] = useState<DBStudent | null>(null);
  const [evalRatings, setEvalRatings] = useState<Record<string, number>>({});
  const [evalSaving, setEvalSaving] = useState(false);

  // Attendance State (เช็คชื่อการมาเรียนของแต่ละวิชา)
  const [attendanceSubjectId, setAttendanceSubjectId] = useState("");
  const [attendanceClassroomId, setAttendanceClassroomId] = useState("");
  const [attendanceRows, setAttendanceRows] = useState<Record<string, AttendanceYearlyRow>>({});
  const [attendanceTotalWeeks, setAttendanceTotalWeeks] = useState(0);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);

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

  const loadGrades = async (authToken: string, term?: string) => {
    const query = term ? `?term=${encodeURIComponent(term)}` : "";
    const res = await fetch(`/api/grades${query}`, { headers: { Authorization: `Bearer ${authToken}` } });
    if (res.ok) setGrades(await res.json());
  };

  useEffect(() => {
    if (loading) return;
    if (!teacherUser || (teacherUser.role !== "teacher" && teacherUser.role !== "admin")) {
      router.push("/login");
      return;
    }
    if (!token) return;

    let cancelled = false;
    const loadInitialData = async () => {
      setInitialDataLoading(true);
      const settingsRequest = fetch("/api/public/settings")
        .then(r => r.json())
        .then(s => {
        const termStr = `${s.term}/${s.academic_year}`;
        setEnterTerm(termStr);
        setStatusTerm(termStr);
        setSettingsStartDate(s.start_date ?? "");
        setSettingsEndDate(s.end_date ?? "");
        setMidtermMax(s.midterm_max_score ?? 50);
        setFinalMax(s.final_max_score ?? 50);
        setAttendanceTotalWeeks(Number(s.attendance_total_weeks ?? 0));
        setActiveSettingId(s.id);
        if (Array.isArray(s.schedule_days)) setScheduleDaysConfig(s.schedule_days);
        const todayStr = new Date().toISOString().split("T")[0];
        setIsGradingActive(todayStr >= (s.start_date ?? "") && todayStr <= (s.end_date ?? ""));
        return s;
      });

      // Resolve the active term first, then request only that term's records.
      // Fetching every historic student, subject and grade row made each teacher
      // login increasingly expensive as a school accumulated data.
      const setting = await settingsRequest;
      const activeTerm = `${setting.term}/${setting.academic_year}`;
      const settingQuery = setting?.id ? `?settingId=${setting.id}` : "";
      await Promise.allSettled([
        fetch(`/api/students${settingQuery}`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : []).then(data => { if (Array.isArray(data)) setStudents(data); }),
        fetch(`/api/subjects${settingQuery}`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : []).then(data => { if (Array.isArray(data)) setSubjectsList(data); }),
        loadGrades(token, activeTerm),
        fetch("/api/public/classrooms").then(r => r.ok ? r.json() : []).then((data: DBClassroom[]) => {
          if (Array.isArray(data)) {
            setClassrooms(data);
            setHomeroomClass(data.find(c => c.homeroom_teacher_ids?.includes(teacherUser.id)) || null);
          }
        }),
      ]);
      if (!cancelled) setInitialDataLoading(false);
    };
    void loadInitialData();

    setEnterClassroom("");
    setStatusClassroom("");
    return () => { cancelled = true; };
  }, [loading, teacherUser, token, router]);

  // The login success dialog is created on /login and can survive the client
  // navigation. Close it as soon as this portal has finished its initial load.
  useEffect(() => {
    if (!initialDataLoading) Swal.close();
  }, [initialDataLoading]);

  const ACTIVE_DAYS = ALL_DAYS.filter(d => scheduleDaysConfig.includes(d.value));

  useEffect(() => {
    if (!token || !activeSettingId || !["dashboard", "schedule", "homeroom", "yearly-average"].includes(activeTab)) return;
    fetch(`/api/schedule-periods?settingId=${activeSettingId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSchedulePeriods(data); })
      .catch(console.error);
    fetch(`/api/schedules?settingId=${activeSettingId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setScheduleEntries(data); })
      .catch(console.error);
    fetch(`/api/grades/rankings/check-combined?settingId=${activeSettingId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        setCombinedAvailable(data.combined_available === true);
        if (Array.isArray(data.settings)) setOtherTermSettings(data.settings);
      })
      .catch(console.error);
    setRankingTermSettingId(null);
  }, [token, activeSettingId, activeTab]);

  useEffect(() => {
    if (!token || !activeSettingId || activeTab !== "homeroom") return;
    const sid = rankingTermSettingId || activeSettingId;
    setRankingsLoaded(false);
    setRankingsData([]);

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
        if (Array.isArray(data)) {
          setRankingsData(data);
          setRankingsLoaded(true);
        } else {
          setRankingsData([]);
          setRankingsLoaded(true);
        }
      })
      .catch(err => {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          console.error('Rankings request timeout');
        } else {
          console.error('Rankings fetch error:', err);
        }
        setRankingsData([]);
        setRankingsLoaded(true);
      });

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [token, activeSettingId, rankingTermSettingId, activeTab, rankingsRetryTrigger]);

  useEffect(() => {
    if (!token || !activeSettingId || !teacherUser || activeTab !== "homeroom") return;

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
        const [termClassrooms, termStudents, termSubjects, termGrades] = await Promise.all([
          classroomsRes.ok ? classroomsRes.json() : [],
          studentsRes.ok ? studentsRes.json() : [],
          subjectsRes.ok ? subjectsRes.json() : [],
          gradesRes.ok ? gradesRes.json() : [],
        ]);
        if (cancelled) return;
        const classroomList = Array.isArray(termClassrooms) ? termClassrooms as DBClassroom[] : [];
        setHomeroomTermData({
          settingId,
          classroom: classroomList.find(item => item.homeroom_teacher_ids?.includes(teacherUser.id)) || null,
          students: Array.isArray(termStudents) ? termStudents as DBStudent[] : [],
          grades: Array.isArray(termGrades) ? termGrades as DBGrade[] : [],
          subjects: Array.isArray(termSubjects) ? termSubjects as DBSubject[] : [],
        });
      })
      .catch(err => {
        clearTimeout(timeoutId);
        if (err.name !== 'AbortError') {
          console.error('Homeroom term data fetch error:', err);
        }
        if (!cancelled) {
          setHomeroomTermData({
            settingId,
            classroom: null,
            students: [],
            grades: [],
            subjects: [],
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [token, activeSettingId, rankingTermSettingId, activeTab, otherTermSettings, teacherUser, enterTerm]);

  useEffect(() => {
    if (!token || !activeSettingId || !combinedAvailable || activeTab !== "yearly-average") {
      setRankingsCombinedData([]);
      setRankingsCombinedLoaded(false);
      return;
    }
    setRankingsCombinedLoaded(false);
    fetch(`/api/grades/rankings?settingId=${activeSettingId}&mode=combined`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) { setRankingsCombinedData(data); setRankingsCombinedLoaded(true); } })
      .catch(console.error);
  }, [token, activeSettingId, combinedAvailable, activeTab]);

  useEffect(() => {
    if (!token || activeTab !== "evaluate") return;
    fetch("/api/evaluations/topics", { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (Array.isArray(data)) setEvalTopics(data); })
      .catch(console.error);
  }, [token, activeTab]);

  useEffect(() => {
    if (!enterClassroom) return;
    const classStudents = students.filter(s => s.classroom_id === enterClassroom);
    const subjectObj = subjectsList.find(s => s.name?.trim().toLowerCase() === enterSubject?.trim().toLowerCase() && s.setting_id === activeSettingId);
    const combined = subjectObj?.subject_type === "activity" && subjectObj?.score_display_mode === "combined";
    const newRowScores: Record<string, RowScore> = {};
    classStudents.forEach(s => {
      const existing = grades.find(
        g => g.student_id === s.student_id &&
          g.subject.trim().toLowerCase() === enterSubject.trim().toLowerCase() &&
          g.term === enterTerm
      );
      if (combined) {
        newRowScores[s.student_id] = {
          midterm: existing ? String((existing.midterm_score ?? 0) + (existing.final_score ?? 0)) : "",
          final: "0",
        };
      } else {
        newRowScores[s.student_id] = {
          midterm: existing && existing.midterm_score != null ? String(existing.midterm_score) : "",
          final: existing && existing.final_score != null ? String(existing.final_score) : "",
        };
      }
    });
    setRowScores(newRowScores);
  }, [enterClassroom, enterSubject, enterTerm, students, grades, subjectsList, activeSettingId]);

  const handleRetryRankings = () => {
    setRankingsRetryTrigger(prev => prev + 1);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    router.push("/login");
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
      confirmButtonColor: "#4f46e5",
      inputValidator: (value) => {
        if (!value || value.length < 6) {
          return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร!";
        }
      }
    });

    if (newPassword) {
      const res = await fetch("/api/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newPassword }),
      });

      if (res.ok) {
        Swal.fire("สำเร็จ!", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "success");
      } else {
        const data = await res.json();
        Swal.fire("ข้อผิดพลาด", data.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้", "error");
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
        confirmButtonColor: "#ef4444",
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
        title: "เชื่อมต่อบัญชีโซเชิก",
        text: "เลือกบริการที่คุณต้องการใช้เชื่อมต่อกับบัญชีของคุณ",
        icon: "question",
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: "ยกเลิก",
        cancelButtonColor: "#6b7280",
        html: `
          <div class="flex flex-col gap-3 mt-4 text-foreground text-left">
            <button id="link-google-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-indigo-500 hover:bg-indigo-50/5 dark:hover:bg-indigo-500/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ Google</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-line-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-emerald-500 hover:bg-emerald-50/5 dark:hover:bg-emerald-500/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#06C755">
                  <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ LINE</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-facebook-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-blue-600 hover:bg-blue-50/5 dark:hover:bg-blue-600/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#1877F2">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ Facebook</span>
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

  const handleSaveRow = async (student: DBStudent) => {
    const row = rowScores[student.student_id];
    if (!enterSubject.trim()) {
      Swal.fire({ icon: "warning", title: "กรุณากรอกชื่อวิชา", confirmButtonColor: "#4f46e5" });
      return;
    }
    if (!row || (row.midterm === "" && row.final === "")) {
      Swal.fire({ icon: "warning", title: "กรุณากรอกคะแนนอย่างน้อย 1 ช่อง", confirmButtonColor: "#4f46e5" });
      return;
    }

    const res = await fetch("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        student_id: student.student_id,
        subject: enterSubject.trim(),
        midterm_score: row.midterm === "" ? null : Number(row.midterm),
        final_score: isCombined || row.final === "" ? null : Number(row.final),
        term: enterTerm,
      }),
    });

    if (!res.ok) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "#4f46e5" });
      return;
    }

    if (token) await loadGrades(token);

    Swal.fire({
      title: "บันทึกสำเร็จ!",
      text: `บันทึกคะแนน ${student.name} เรียบร้อยแล้ว`,
      icon: "success",
      timer: 1200,
      showConfirmButton: false,
    });
  };

  const handleSaveAll = async () => {
    if (!enterSubject.trim()) {
      Swal.fire({ icon: "warning", title: "กรุณากรอกชื่อวิชาก่อน", confirmButtonColor: "#4f46e5" });
      return;
    }
    const classStudents = students.filter(s => s.classroom_id === enterClassroom);
    const toSave = classStudents.filter(s => {
      const r = rowScores[s.student_id];
      return r?.midterm !== "" || r?.final !== "";
    });

    if (toSave.length === 0) {
      Swal.fire({ icon: "info", title: "ไม่มีข้อมูลให้บันทึก", text: "กรุณากรอกคะแนนนักเรียนก่อน", confirmButtonColor: "#4f46e5" });
      return;
    }

    const result = await Swal.fire({
      title: `บันทึกคะแนน ${toSave.length} คน?`,
      text: `วิชา: ${enterSubject} | เทอม: ${enterTerm}`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#4f46e5",
      cancelButtonColor: "#64748b",
      confirmButtonText: "บันทึกทั้งหมด",
      cancelButtonText: "ยกเลิก",
    });

    if (!result.isConfirmed) return;

    const responses = await Promise.all(toSave.map(s => {
      const row = rowScores[s.student_id];
      return fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          student_id: s.student_id,
          subject: enterSubject.trim(),
          midterm_score: row.midterm === "" ? null : Number(row.midterm),
          final_score: isCombined || row.final === "" ? null : Number(row.final),
          term: enterTerm,
        }),
      });
    }));

    const failed = responses.some(res => !res.ok);

    if (token) await loadGrades(token);

    if (failed) {
      Swal.fire({
        title: "บันทึกบางรายการไม่สำเร็จ",
        text: "กรุณาตรวจสอบและบันทึกคะแนนใหม่อีกครั้ง",
        icon: "warning",
        confirmButtonColor: "#4f46e5",
      });
    } else {
      Swal.fire({
        title: "บันทึกสำเร็จ!",
        text: `บันทึกคะแนนทั้งหมด ${toSave.length} คน เรียบร้อยแล้ว`,
        icon: "success",
        confirmButtonColor: "#4f46e5",
      });
    }
  };

  const handleDeleteGrade = async (id: string) => {
    const result = await Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "ข้อมูลคะแนนนี้จะถูกลบอย่างถาวร!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
    });
    if (result.isConfirmed) {
      await fetch(`/api/grades/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (token) await loadGrades(token);
      Swal.fire("ลบสำเร็จ!", "", "success");
    }
  };

  const loadEvalRecords = async (subjectId: string, authToken: string) => {
    setEvalRecordsLoading(true);
    try {
      const res = await fetch(`/api/evaluations?subjectId=${subjectId}`, { headers: { Authorization: `Bearer ${authToken}` } });
      setEvalRecords(res.ok ? await res.json() : []);
    } finally {
      setEvalRecordsLoading(false);
    }
  };

  const handleSelectEvalSubject = (subjectId: string) => {
    setEvalSubjectId(subjectId);
    setEvalClassroomId("");
    setEvalRecords([]);
    if (token) loadEvalRecords(subjectId, token);
  };

  const handleOpenEvalModal = (student: DBStudent) => {
    const prefilled: Record<string, number> = {};
    evalRecords
      .filter(r => r.student_id === student.student_id)
      .forEach(r => { prefilled[`${r.category}:${r.topic_key}`] = r.rating; });
    setEvalRatings(prefilled);
    setEvalModalStudent(student);
    setEvalModalOpen(true);
  };

  const handleSetEvalRating = (key: string, value: number) => {
    setEvalRatings(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveEvalStudent = async () => {
    if (!evalModalStudent || !evalSubjectId || !token) return;
    const records = Object.entries(evalRatings).map(([key, rating]) => {
      const [category, topicKey] = key.split(/:(.+)/) as ["character" | "rwt", string];
      return { category, topicKey, rating };
    });
    if (records.length === 0) {
      Swal.fire({ icon: "warning", title: "กรุณาเลือกผลการประเมินอย่างน้อย 1 หัวข้อ", confirmButtonColor: "#4f46e5" });
      return;
    }
    setEvalSaving(true);
    try {
      const res = await fetch("/api/evaluations/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          studentId: evalModalStudent.student_id,
          subjectId: evalSubjectId,
          term: enterTerm,
          records,
        }),
      });
      if (!res.ok) {
        Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "#4f46e5" });
        return;
      }
      await loadEvalRecords(evalSubjectId, token);
      setEvalModalOpen(false);
      Swal.fire({ title: "บันทึกสำเร็จ!", icon: "success", timer: 1200, showConfirmButton: false });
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
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(
          `/api/evaluations?studentId=${student.student_id}&subjectId=${evalSubjectId}&term=${encodeURIComponent(enterTerm)}`,
          { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) {
          Swal.fire("ข้อผิดพลาด", "ไม่สามารถยกเลิกการประเมินได้", "error");
          return;
        }
        await loadEvalRecords(evalSubjectId, token);
        Swal.fire({ title: "ยกเลิกการประเมินสำเร็จ!", icon: "success", timer: 1200, showConfirmButton: false });
      } catch (err) {
        console.error(err);
        Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการยกเลิกการประเมิน", "error");
      }
    }
  };

  const loadAttendanceRecords = async (subjectId: string, classroomId: string, academicYear: string, authToken: string) => {
    setAttendanceLoading(true);
    try {
      const res = await fetch(`/api/attendance/yearly?subjectId=${subjectId}&classroomId=${classroomId}&academicYear=${encodeURIComponent(academicYear)}`, { headers: { Authorization: `Bearer ${authToken}` } });
      const data = res.ok ? await res.json() : { total_weeks: 0, records: [] };
      const map: Record<string, AttendanceYearlyRow> = {};
      for (const row of data.records) map[row.student_id] = row;
      setAttendanceRows(map);
      setAttendanceTotalWeeks(Number(data.total_weeks ?? 0));
    } finally {
      setAttendanceLoading(false);
    }
  };

  const handleSelectAttendanceSubject = (subjectId: string) => {
    setAttendanceSubjectId(subjectId);
    setAttendanceClassroomId("");
    setAttendanceRows({});
  };

  useEffect(() => {
    if (!token || !attendanceSubjectId || !attendanceClassroomId) return;
    loadAttendanceRecords(attendanceSubjectId, attendanceClassroomId, enterTerm.split("/")[1] || "", token);
  }, [attendanceSubjectId, attendanceClassroomId, token, enterTerm]);

  const handleSetAttendanceDays = (studentId: string, field: keyof Omit<AttendanceYearlyRow, "student_id">, value: string) => {
    const parsed = Math.max(0, Number.parseInt(value || "0", 10) || 0);
    setAttendanceRows(prev => ({
      ...prev,
      [studentId]: (() => {
        const current = prev[studentId] ?? { student_id: studentId, present_days: 0, sick_leave_days: 0, personal_leave_days: 0 };
        const otherDays = current.present_days + current.sick_leave_days + current.personal_leave_days - (current[field] || 0);
        return { ...current, [field]: attendanceTotalWeeks > 0 ? Math.min(parsed, Math.max(0, attendanceTotalWeeks - otherDays)) : parsed };
      })(),
    }));
  };

  const handleSaveAllAttendance = async () => {
    if (!attendanceSubjectId || !attendanceClassroomId || !token) return;
    if (attendanceTotalWeeks <= 0) return;
    const records = attendanceClassroomStudents.map(s => {
      const row = attendanceRows[s.student_id] ?? { present_days: 0, sick_leave_days: 0, personal_leave_days: 0 };
      return { studentId: s.student_id, presentDays: row.present_days, sickLeaveDays: row.sick_leave_days, personalLeaveDays: row.personal_leave_days };
    });
    if (records.some(r => r.presentDays + r.sickLeaveDays + r.personalLeaveDays > attendanceTotalWeeks)) {
      Swal.fire({ icon: "warning", title: "จำนวนวันรวมของนักเรียนต้องไม่เกินจำนวนสัปดาห์ทั้งหมด", confirmButtonColor: "#4f46e5" });
      return;
    }
    setAttendanceSaving(true);
    try {
      const res = await fetch("/api/attendance/yearly", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          subjectId: attendanceSubjectId,
          classroomId: attendanceClassroomId,
          academicYear: enterTerm.split("/")[1] || "",
          records,
        }),
      });
      if (!res.ok) {
        Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "#4f46e5" });
        return;
      }
      Swal.fire({ title: "บันทึกสำเร็จ!", icon: "success", timer: 1200, showConfirmButton: false });
    } finally {
      setAttendanceSaving(false);
    }
  };

  const handleSaveAttendanceRow = async (student: DBStudent) => {
    if (!attendanceSubjectId || !attendanceClassroomId || !token || attendanceTotalWeeks <= 0) return;
    const row = attendanceRows[student.student_id] ?? { present_days: 0, sick_leave_days: 0, personal_leave_days: 0 };
    const total = row.present_days + row.sick_leave_days + row.personal_leave_days;
    if (total > attendanceTotalWeeks) return;
    setAttendanceSaving(true);
    try {
      const res = await fetch("/api/attendance/yearly", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          subjectId: attendanceSubjectId,
          classroomId: attendanceClassroomId,
          academicYear: enterTerm.split("/")[1] || "",
          records: [{ studentId: student.student_id, presentDays: row.present_days, sickLeaveDays: row.sick_leave_days, personalLeaveDays: row.personal_leave_days }],
        }),
      });
      if (!res.ok) {
        Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "#4f46e5" });
        return;
      }
      Swal.fire({ title: "บันทึกสำเร็จ", text: `บันทึกข้อมูล ${student.name} เรียบร้อยแล้ว`, icon: "success", timer: 1200, showConfirmButton: false });
    } finally {
      setAttendanceSaving(false);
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
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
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

  const handleChangeDisplayMode = async (mode: "separate" | "combined") => {
    if (!currentSubjectObj) return;
    const res = await fetch(`/api/subjects/${currentSubjectObj.id}/display-mode`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score_display_mode: mode }),
    });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "เปลี่ยนรูปแบบคะแนนไม่สำเร็จ", confirmButtonColor: "#4f46e5" });
      return;
    }
    setSubjectsList(prev => prev.map(s => s.id === currentSubjectObj.id ? { ...s, score_display_mode: mode } : s));
  };

  const handleScoreChange = (val: string, max: number) => {
    if (val === "") return "";
    const num = Number(val);
    if (isNaN(num) || num < 0) return "0";
    if (num > max) return max.toString();
    return num.toString();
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
    const sg = gradeSource.filter(g => {
      const subject = subjectSource.find(s =>
        s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() &&
        s.setting_id === targetSettingId
      );
      return g.student_id === studentId && subject && (!targetTerm || g.term === targetTerm);
    });
    let totalPoints = 0;
    let totalCredits = 0;
    sg.forEach(g => {
      const subject = subjectSource.find(s =>
        s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() &&
        s.setting_id === targetSettingId
      );
      if (subject?.subject_type === "activity") return;
      const mMax = Number(subject?.midterm_max_score) || midtermMax;
      const fMax = Number(subject?.final_max_score) || finalMax;
      const creditHours = Number(subject?.credit_hours) || 1;
      const t = (g.midterm_score ?? 0) + (g.final_score ?? 0);
      const percent = mMax + fMax > 0 ? (t / (mMax + fMax)) * 100 : 0;
      let point = 0;
      if (percent >= 80) point = 4;
      else if (percent >= 75) point = 3.5;
      else if (percent >= 70) point = 3;
      else if (percent >= 65) point = 2.5;
      else if (percent >= 60) point = 2;
      else if (percent >= 55) point = 1.5;
      else if (percent >= 50) point = 1;
      totalPoints += point * creditHours;
      totalCredits += creditHours;
    });
    if (totalCredits === 0) return "0.00";
    return (totalPoints / totalCredits).toFixed(2);
  };

  const currentSubjectObj = subjectsList.find(s => s.name?.trim().toLowerCase() === enterSubject?.trim().toLowerCase() && s.setting_id === activeSettingId);
  const currentMidtermMax = Number(currentSubjectObj?.midterm_max_score) || midtermMax;
  const currentFinalMax = Number(currentSubjectObj?.final_max_score) || finalMax;
  const currentSubjectType = currentSubjectObj?.subject_type ?? "main";
  const currentDisplayMode = currentSubjectObj?.score_display_mode ?? "separate";
  const isCombined = currentSubjectType === "activity" && currentDisplayMode === "combined";

  const currentClassroomStudents = students.filter(s => s.classroom_id === enterClassroom);
  const statusStudents = students.filter(s => s.classroom_id === statusClassroom);
  const displayedHomeroomClass = homeroomTermData?.classroom ?? homeroomClass;
  const displayedHomeroomStudents = (homeroomTermData?.students ?? students)
    .filter(s => s.classroom_id === displayedHomeroomClass?.id);
  const displayedHomeroomGrades = homeroomTermData?.grades ?? grades;
  const displayedHomeroomSubjects = homeroomTermData?.subjects ?? subjectsList;
  const homeroomStudents = students.filter(s => s.classroom_id === homeroomClass?.id);

  const savedCount = currentClassroomStudents.filter(s => {
    return grades.some(g => g.student_id === s.student_id && g.subject.trim().toLowerCase() === enterSubject.trim().toLowerCase() && g.term === enterTerm);
  }).length;

  const mySubjects = (teacherUser?.role === "admin"
    ? subjectsList.filter(s => s.setting_id === activeSettingId)
    : subjectsList.filter(s => s.teacher_id === teacherUser?.id && s.setting_id === activeSettingId)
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

  const evalActiveTopics = evalTopics.filter(t => t.is_active).sort((a, b) => a.sort_order - b.sort_order);
  const evalClassroomOptions = classrooms.filter(c => mySubjects.find(s => s.id === evalSubjectId)?.classroom_ids?.includes(c.id));
  const evalClassroomStudents = students.filter(s => s.classroom_id === evalClassroomId);
  const isEvalTermActive = isEvaluationTermOpen(enterTerm.split("/")[0]);
  const isEvalActive = isGradingActive && isEvalTermActive;

  const attendanceClassroomOptions = classrooms.filter(c => mySubjects.find(s => s.id === attendanceSubjectId)?.classroom_ids?.includes(c.id));
  const attendanceClassroomStudents = students.filter(s => s.classroom_id === attendanceClassroomId);

  const hasUnsavedGradeChanges = activeTab === "enter" && Boolean(enterSubject && enterClassroom) &&
    currentClassroomStudents.some(student => {
      const draft = rowScores[student.student_id] ?? { midterm: "", final: "" };
      const saved = grades.find(g =>
        g.student_id === student.student_id &&
        g.subject.trim().toLowerCase() === enterSubject.trim().toLowerCase() &&
        g.term === enterTerm
      );
      const draftMidterm = draft.midterm === "" ? null : Number(draft.midterm);
      const savedMidterm = saved?.midterm_score ?? null;
      if (draftMidterm !== savedMidterm) return true;
      if (isCombined) return false;
      const draftFinal = draft.final === "" ? null : Number(draft.final);
      const savedFinal = saved?.final_score ?? null;
      return draftFinal !== savedFinal;
    });

  const showUnsavedGradeWarning = () => {
    void Swal.fire({
      icon: "warning",
      title: "ยังไม่ได้บันทึกคะแนน",
      text: "กรุณากด “บันทึก” ให้เรียบร้อยก่อนย้อนกลับหรือไปยังเมนูอื่น",
      confirmButtonText: "ตกลง",
      confirmButtonColor: "#4f46e5",
    });
  };

  const handleTabChange = (tab: Tab) => {
    if (tab !== activeTab && hasUnsavedGradeChanges) {
      showUnsavedGradeWarning();
      return;
    }
    setActiveTab(tab);
  };

  const handleEnterGradesBack = () => {
    if (hasUnsavedGradeChanges) {
      showUnsavedGradeWarning();
      return;
    }
    if (enterClassroom) {
      setEnterClassroom("");
    } else {
      setEnterSubject("");
    }
  };

  useEffect(() => {
    if (!hasUnsavedGradeChanges) return;

    const handlePopState = () => {
      window.history.pushState({ gradeGuard: true }, "", window.location.href);
      showUnsavedGradeWarning();
    };

    window.history.pushState({ gradeGuard: true }, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [hasUnsavedGradeChanges]);

  if (isLoggingOut) return <LoadingScreen title="กำลังออกจากระบบ..." subtitle="ขอบคุณที่ใช้งานระบบ" />;
  if (!isClient || loading || !teacherUser || initialDataLoading) return <SkeletonTeacherPortal />;

  const myScheduleEntries = scheduleEntries.filter(e => {
    if (e.teacher_id) return e.teacher_id === teacherUser?.id;
    const subj = subjectsList.find(s => s.id === e.subject_id && s.setting_id === activeSettingId);
    return subj?.teacher_id === teacherUser?.id;
  });

  const scoredActivitySubjects = subjectsList.filter(s =>
    s.subject_type === "activity" &&
    s.setting_id === activeSettingId &&
    (Number(s.midterm_max_score) + Number(s.final_max_score)) > 0
  );
  const useCombinedActivity = scoredActivitySubjects.length >= 2;

  const getCombinedActivityResult = (studentId: string, termStr: string) => {
    if (!useCombinedActivity) return null;
    let totalScore = 0;
    let totalMax = 0;
    scoredActivitySubjects.forEach(sub => {
      const mMax = Number(sub.midterm_max_score) || 0;
      const fMax = Number(sub.final_max_score) || 0;
      totalMax += mMax + fMax;
      const g = grades.find(gr =>
        gr.student_id === studentId &&
        gr.subject.trim().toLowerCase() === sub.name.trim().toLowerCase() &&
        gr.term === termStr
      );
      if (g) totalScore += (g.midterm_score ?? 0) + (g.final_score ?? 0);
    });
    if (totalMax === 0) return null;
    const percent = (totalScore / totalMax) * 100;
    return {
      totalScore, totalMax, percent,
      pass: percent >= 50,
      label: percent >= 50 ? "ผ่าน" : "ไม่ผ่าน",
      color: percent >= 50
        ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
        : "bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30",
    };
  };

  const handleExportTeacherSchedule = () => {
    if (!schedulePeriods.length || !myScheduleEntries.length) return;
    const teacherName = teacherUser?.username || "ครู";
    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const thBase = "padding:5px 8px;background:#1e293b;color:#f8fafc;font-size:10px;font-weight:700;text-align:center;border:1px solid #334155;";
    const periodHeader = `<th style="${thBase}text-align:left;min-width:80px;">คาบ</th>`;
    const dayHeaders = ACTIVE_DAYS.map(d => `<th style="${thBase}min-width:100px;">วัน${d.label}</th>`).join("");
    const rows = schedulePeriods.map(p => {
      const pCell = `<td style="padding:5px 8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle;">
        ${p.label ? `<div style="font-size:9px;color:#d97706;font-weight:700;">${p.label}</div>` : ""}
        <div style="color:#374151;">คาบ ${p.period_no}</div>
        <div style="font-size:9px;color:#94a3b8;font-weight:400;">${p.start_time}–${p.end_time}</div>
      </td>`;
      if (p.is_break) {
        return `<tr>${pCell}<td colspan="${ACTIVE_DAYS.length}" style="padding:5px;text-align:center;background:#f1f5f9;border:1px solid #e2e8f0;color:#94a3b8;font-size:10px;">${p.label || "พักเบรก"}</td></tr>`;
      }
      const cells = ACTIVE_DAYS.map(d => {
        const entries = myScheduleEntries.filter(e => Number(e.day_of_week) === d.value && e.period_id === p.id);
        if (!entries.length) return `<td style="border:1px solid #f1f5f9;min-width:100px;"></td>`;
        return `<td style="padding:5px 6px;border:1px solid #bfdbfe;background:#eff6ff;text-align:center;vertical-align:middle;">
          ${entries.map(e => `<div style="margin-bottom:2px;">
            <div style="font-size:11px;font-weight:700;color:#1e40af;">${e.subject_name}</div>
            <div style="font-size:9px;color:#3b82f6;">ห้อง ${e.classroom_name}</div>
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
  .print-btn{position:fixed;top:12px;right:12px;padding:8px 18px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);}
  @media print{.print-btn{display:none;} @page{margin:1cm;size:A4 landscape;}}
</style>
</head><body>
<button class="print-btn" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>พิมพ์ / บันทึก PDF</button>
<h1>ตารางสอน · ${teacherName}</h1>
<div class="meta">เทอม ${enterTerm} · ออกรายงาน ณ ${dateStr}</div>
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
        <td style="${tdStyle}">${s.student_number || i + 1}</td>
        <td style="${tdStyle}">${s.student_id}</td>
        <td style="${tdLabelStyle}">${s.name}</td>
      </tr>
    `).join("");

    const html = `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>รายชื่อนักเรียน · ${enterSubject}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Sans+Arabic:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:'Amiri','Cairo','Noto Naskh Arabic','Noto Sans Arabic','Inter','Sarabun',ui-sans-serif,system-ui,sans-serif;background:#fff;color:#1e293b;padding:20px;font-size:14px;}
  h1{font-size:22px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:14px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;right:12px;padding:8px 18px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);z-index:100;}
  @media print{.print-btn{display:none;} @page{margin:1cm;size:A4 portrait;}}
</style>
</head><body>
<button class="print-btn" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>พิมพ์ / บันทึก PDF</button>
<h1>รายชื่อนักเรียน · ${enterSubject}</h1>
<div class="meta">ห้อง ${classroomName} · เทอม ${enterTerm} · ออกรายงาน ณ ${dateStr}</div>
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

  const handleExportClassStudentListExcel = () => {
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

    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 8 }, { wch: 16 }, { wch: 32 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    const sheetName = enterSubject.replace(/[\\/*?:[\]]/g, "").slice(0, 31) || "รายชื่อนักเรียน";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `รายชื่อนักเรียน_${enterSubject}_${classroomName}.xlsx`);
  };

  return (
    <div className="min-h-screen flex flex-col relative bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 grid-backdrop opacity-50 -z-10" />

      <Header
        teacherName={teacherUser?.username || "ครู"}
        homeroomClassName={homeroomClass?.name || null}
        isGradingActive={isGradingActive}
        term={enterTerm}
        userEmail={teacherUser?.email}
        onConnectGoogle={handleConnectGoogle}
        onChangePassword={handleChangePassword}
        onLogout={handleLogout}
        schoolId={teacherUser?.school_id}
        isCoAdmin={Boolean(teacherUser?.is_co_admin)}
      />

      <TabNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onTabChange={handleTabChange}
        enterBadge={enterSubject && enterClassroom ? `${savedCount}/${currentClassroomStudents.length}` : undefined}
        homeroomBadge={homeroomClass ? homeroomStudents.length : undefined}
        isClerical={teacherUser?.is_clerical}
      />

      {/* ===== MAIN CONTENT ===== */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 animate-fade-in-up">
        {Boolean(teacherUser?.is_co_admin) && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-500/8 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  คุณได้รับแต่งตั้งเป็นผู้ช่วยผู้ดูแลระบบ (Co-admin)
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  คุณสามารถเข้าถึงและจัดการข้อมูลระบบแอดมินตามสิทธิ์ที่ได้รับมอบหมายได้
                </div>
              </div>
            </div>
            <button
              onClick={() => router.push("/admin")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
            >
              <span>ไปหน้าระบบแอดมิน</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeTab === "dashboard" && (
          <>
            <CalendarTimeline
              schoolId={teacherUser?.school_id}
              academicYear={enterTerm.split("/")[1]}
              userRole="teacher"
            />
            <DashboardTab
              isGradingActive={isGradingActive}
              settingsStartDate={settingsStartDate}
              settingsEndDate={settingsEndDate}
              teacherName={teacherUser?.username || "ครู"}
              homeroomClass={homeroomClass}
              homeroomStudents={homeroomStudents}
              mySubjects={mySubjects}
              students={students}
              classrooms={classrooms}
              grades={grades}
              term={enterTerm}
              myScheduleEntries={myScheduleEntries}
              setActiveTab={setActiveTab}
              setEnterSubject={setEnterSubject}
              setEnterClassroom={setEnterClassroom}
              setEvaluateSubjectId={setEvalSubjectId}
              setEvaluateClassroomId={setEvalClassroomId}
              setAttendanceSubjectId={setAttendanceSubjectId}
              setAttendanceClassroomId={setAttendanceClassroomId}
            />
          </>
        )}

        {activeTab === "enter" && (
          <EnterGradesTab
            isGradingActive={isGradingActive}
            settingsStartDate={settingsStartDate}
            settingsEndDate={settingsEndDate}
            mySubjects={gradeSubjects}
            enterSubject={enterSubject}
            setEnterSubject={setEnterSubject}
            enterClassroom={enterClassroom}
            setEnterClassroom={setEnterClassroom}
            enterTerm={enterTerm}
            students={students}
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
            savedCount={savedCount}
            onNavigateBack={handleEnterGradesBack}
            onSaveAll={handleSaveAll}
            onPrintStudentList={handlePrintClassStudentList}
            onExportStudentListExcel={handleExportClassStudentListExcel}
            useCombinedActivity={useCombinedActivity}
            scoredActivitySubjects={scoredActivitySubjects}
            getCombinedActivityResult={getCombinedActivityResult}
            rowScores={rowScores}
            setRowScores={setRowScores}
            handleScoreChange={handleScoreChange}
            onSaveRow={handleSaveRow}
            onDeleteGrade={handleDeleteGrade}
          />
        )}

        {activeTab === "status" && (
          <StatusTab
            mySubjects={gradeSubjects}
            statusSubject={statusSubject}
            setStatusSubject={setStatusSubject}
            statusClassroom={statusClassroom}
            setStatusClassroom={setStatusClassroom}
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
          />
        )}

        {activeTab === "yearly-average" && (
          <YearlyAverageTab
            homeroomClass={homeroomClass}
            combinedAvailable={combinedAvailable}
            rankingsCombinedLoaded={rankingsCombinedLoaded}
            rankingsCombinedData={rankingsCombinedData}
          />
        )}

        {activeTab === "schedule" && (
          <ScheduleTab
            schedulePeriods={schedulePeriods}
            myScheduleEntries={myScheduleEntries}
            activeDays={ACTIVE_DAYS}
            onExport={handleExportTeacherSchedule}
          />
        )}

        {activeTab === "evaluate" && (
          <EvaluateTab
            isEvalActive={isEvalActive}
            isGradingActive={isGradingActive}
            isEvalTermActive={isEvalTermActive}
            settingsStartDate={settingsStartDate}
            settingsEndDate={settingsEndDate}
            mySubjects={mySubjects}
            evalSubjectId={evalSubjectId}
            onSelectSubject={handleSelectEvalSubject}
            evalClassroomId={evalClassroomId}
            setEvalClassroomId={setEvalClassroomId}
            evalClassroomOptions={evalClassroomOptions}
            evalClassroomStudents={evalClassroomStudents}
            evalActiveTopics={evalActiveTopics}
            evalRecords={evalRecords}
            evalRecordsLoading={evalRecordsLoading}
            onNavigateBack={() => {
              if (evalClassroomId) {
                setEvalClassroomId("");
              } else {
                setEvalSubjectId("");
                setEvalRecords([]);
              }
            }}
            onOpenStudent={handleOpenEvalModal}
            onCancelEvaluation={handleCancelEvaluation}
          />
        )}

        {activeTab === "attendance" && (
          <AttendanceTab
            mySubjects={mySubjects}
            attendanceSubjectId={attendanceSubjectId}
            onSelectSubject={handleSelectAttendanceSubject}
            attendanceClassroomId={attendanceClassroomId}
            setAttendanceClassroomId={setAttendanceClassroomId}
            attendanceClassroomOptions={attendanceClassroomOptions}
            attendanceClassroomStudents={attendanceClassroomStudents}
            attendanceRows={attendanceRows}
            totalWeeks={attendanceTotalWeeks}
            onSetDays={handleSetAttendanceDays}
            attendanceLoading={attendanceLoading}
            attendanceSaving={attendanceSaving}
            onSaveAll={handleSaveAllAttendance}
            onSaveRow={handleSaveAttendanceRow}
          />
        )}

        {activeTab === "books" && <CorrespondenceTab />}

        {activeTab === "news" && <NewsTab />}

      </main>

      <EvaluateStudentModal
        isOpen={evalModalOpen}
        student={evalModalStudent}
        characterTopics={evalActiveTopics}
        ratings={evalRatings}
        onSetRating={handleSetEvalRating}
        saving={evalSaving}
        onClose={() => setEvalModalOpen(false)}
        onSave={handleSaveEvalStudent}
      />

      {teacherUser && <ChatWidget userId={teacherUser.id} userRole="teacher" />}
    </div>
  );
}
