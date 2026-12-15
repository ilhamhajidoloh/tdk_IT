"use client";

import { useState, useEffect, useId, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Swal from "sweetalert2";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, ArrowLeft, ArrowRight, AlertTriangle, ChevronDown, Info } from "lucide-react";
import GuestChatWidget from "../components/GuestChatWidget";
import ThemeToggle from "../components/ThemeToggle";
import {
  SchoolLogo,
  type SchoolInfo,
  updateSchoolDocumentMeta,
} from "../components/SchoolBrand";

type LoginTab = "student" | "teacher" | "staff";

interface Classroom {
  id: string;
  name: string;
  student_count?: number | string;
}

interface Teacher {
  id: string;
  username: string;
}

interface Student {
  id: string;
  name: string;
  student_id: string;
  student_number?: number | null;
}

interface NewsItem {
  id: string;
  title: string;
  created_at: string;
}

interface HolidayItem {
  id: string;
  date: string;
  reason: string;
  applies_to?: "all" | "teachers" | "cooks";
}

interface TabConfig {
  label: string;
  shortLabel: string;
  desc: string;
}

const TAB_CONFIG: Record<LoginTab, TabConfig> = {
  student: {
    label: "นักเรียน",
    shortLabel: "นักเรียน",
    desc: "เลือกห้องเรียนและชื่อของตัวเอง",
  },
  teacher: {
    label: "คุณครู",
    shortLabel: "คุณครู",
    desc: "เลือกชื่อบัญชีคุณครู",
  },
  staff: {
    label: "บุคลากร / แอดมิน",
    shortLabel: "บุคลากร",
    desc: "กรอกชื่อผู้ใช้และรหัสผ่าน",
  },
};

const LOGIN_TABS: LoginTab[] = ["student", "teacher", "staff"];
const LAST_ROLE_KEY = "loginRole";

const THAI_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

// Same quiet palette as the public school home page.
const RULE = "border-[#DCE3DF] dark:border-slate-800";
const HELP_HINT = "หากยังเข้าไม่ได้ ให้ติดต่อคุณครูประจำชั้นหรือฝ่ายธุรการ";
const PROVIDER_NAMES: Record<string, string> = { google: "Google", line: "LINE" };

// Turn auth errors into plain Thai. Internal codes such as "CredentialsSignin"
// or "Failed to fetch" are never shown to the user.
function toFriendlyError(raw: unknown, linking: boolean): string {
  const message = raw instanceof Error ? raw.message : typeof raw === "string" ? raw : "";
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) {
    return "เชื่อมต่อระบบไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง";
  }
  if (!/[\u0E00-\u0E7F]/.test(message)) {
    return linking
      ? `ผูกบัญชีไม่สำเร็จ ตรวจสอบรหัสผ่านแล้วลองอีกครั้ง ${HELP_HINT}`
      : `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง ลองอีกครั้ง ${HELP_HINT}`;
  }
  return message === "รหัสผ่านไม่ถูกต้อง" ? `รหัสผ่านไม่ถูกต้อง ลองอีกครั้ง ${HELP_HINT}` : message;
}

const MUTED = "text-[#4A5751] dark:text-slate-400";
const FIELD =
  "h-12 w-full rounded-lg border border-[#A9B5AF] dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 text-base font-medium text-[#14201B] dark:text-slate-100 placeholder:text-[#7a8780] dark:placeholder:text-slate-500 outline-none transition-colors focus:border-[#14201B] dark:focus:border-slate-300 focus:ring-2 focus:ring-[#14201B]/15 dark:focus:ring-slate-300/25";

function formatNewsDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { day: "", month: "" };
  return { day: String(date.getDate()), month: THAI_MONTHS_SHORT[date.getMonth()] };
}

function formatHolidayDate(value: string) {
  const [, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!m || !d) return "";
  return `${d} ${THAI_MONTHS_SHORT[m - 1]}`;
}

function SelectField({
  id,
  label,
  hint,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {hint && <span className={`text-xs ${MUTED}`}>{hint}</span>}
      </div>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          className={`${FIELD} cursor-pointer appearance-none pr-10`}
        >
          {children}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${MUTED}`}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function PasswordInput({
  value,
  onChange,
  show,
  onToggle,
}: {
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
}) {
  const [capsLock, setCapsLock] = useState(false);
  const id = useId();

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          รหัสผ่าน
        </label>
        {capsLock && (
          <span className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Caps Lock เปิดอยู่
          </span>
        )}
      </div>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) =>
            setCapsLock(Boolean(e.getModifierState && e.getModifierState("CapsLock")))
          }
          onKeyUp={(e) =>
            setCapsLock(Boolean(e.getModifierState && e.getModifierState("CapsLock")))
          }
          placeholder="กรอกรหัสผ่านของคุณ"
          required
          className={`${FIELD} pr-12`}
        />
        <button
          type="button"
          onClick={onToggle}
          className={`absolute inset-y-0 right-0 flex w-12 items-center justify-center border-0 bg-transparent ${MUTED} hover:text-[#14201B] dark:hover:text-slate-100`}
          aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function SocialLogin({
  onGoogle,
  onLine,
  onFacebook,
}: {
  onGoogle: () => void;
  onLine: () => void;
  onFacebook: () => void;
}) {
  const btn =
    "group flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#A9B5AF] dark:border-slate-600 bg-transparent text-sm font-semibold hover:bg-white dark:hover:bg-slate-900";

  return (
    <div className="space-y-3">
      <div className={`flex items-center gap-3 text-[13px] ${MUTED}`}>
        <span className="h-px flex-1 bg-[#DCE3DF] dark:bg-slate-800" />
        หรือเข้าด้วยบัญชีที่ผูกไว้
        <span className="h-px flex-1 bg-[#DCE3DF] dark:bg-slate-800" />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onGoogle} className={btn}>
                      <svg
                        className="w-4 h-4 shrink-0 transition-transform group-hover:scale-105"
                        viewBox="0 0 24 24"
                      >
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
          <span>Google</span>
        </button>
        <button type="button" onClick={onLine} className={btn}>
                      <svg
                        className="w-4 h-4 shrink-0 fill-[#06C755] transition-transform group-hover:scale-105"
                        viewBox="0 0 24 24"
                      >
                        <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
                      </svg>
          <span>LINE</span>
        </button>
        <button type="button" onClick={onFacebook} className={btn}>
                      <svg
                        className="w-4 h-4 shrink-0 fill-[#1877F2] transition-transform group-hover:scale-105"
                        viewBox="0 0 24 24"
                      >
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
          <span>Facebook</span>
        </button>
      </div>
    </div>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<LoginTab>("student");
  const [isRedirecting, setIsRedirecting] = useState(false);
  // True from the first submit until the request settles (blocks double submit).
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  // Inline sign-in error shown above the submit button
  // (seeded from ?error= when the OAuth callback sends the user back here)
  const [loginError, setLoginError] = useState(() => {
    const callbackError = searchParams.get("error");
    return callbackError ? toFriendlyError(callbackError, false) : "";
  });

  // Data states
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentYear, setStudentYear] = useState("2568");

  // Form field states
  const [staffUsername, setStaffUsername] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [teacherUsername, setTeacherUsername] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [studentClassroom, setStudentClassroom] = useState("");
  const [studentId, setStudentId] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Mobile shows a role chooser first; desktop always shows the tabbed form.
  const [roleChosen, setRoleChosen] = useState(() => Boolean(searchParams.get("error")));
  const [lastRole, setLastRole] = useState<LoginTab | null>(null);

  // Latest news and next holiday shown beside the form on desktop
  const [news, setNews] = useState<NewsItem[]>([]);
  const [holiday, setHoliday] = useState<HolidayItem | null>(null);

  // Account linking states (initialized from URL params without setState in effect)
  const [linkEmail, setLinkEmail] = useState(() => {
    const email = searchParams.get("linkEmail");
    const provider = searchParams.get("provider");
    const sig = searchParams.get("sig");
    return email && provider && sig ? email : "";
  });
  const [linkProvider, setLinkProvider] = useState(() => {
    const email = searchParams.get("linkEmail");
    const provider = searchParams.get("provider");
    const sig = searchParams.get("sig");
    return email && provider && sig ? provider : "";
  });
  const [linkSig, setLinkSig] = useState(() => {
    const email = searchParams.get("linkEmail");
    const provider = searchParams.get("provider");
    const sig = searchParams.get("sig");
    return email && provider && sig ? sig : "";
  });
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);

  // Current school key
  const [currentSchoolKey, setCurrentSchoolKey] = useState(
    () => searchParams.get("school") || "main"
  );

  useEffect(() => {
    return () => Swal.close();
  }, []);

  const handleTabChange = (tab: LoginTab) => {
    setActiveTab(tab);
    setShowPassword(false);
    setLoginError("");
  };

  const chooseRole = (tab: LoginTab) => {
    handleTabChange(tab);
    setRoleChosen(true);
  };

  // Remember the role used last on this device
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem(LAST_ROLE_KEY);
        if (saved === "student" || saved === "teacher" || saved === "staff") {
          setLastRole(saved);
          setActiveTab(saved);
        }
      } catch {}
    });
  }, []);

  // Initial Public Data Fetching
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const schoolParam =
      urlParams.get("school") ||
      (typeof window !== "undefined" ? localStorage.getItem("selectedSchool") : null) ||
      "main";

    fetch(`/api/public/schools/${encodeURIComponent(schoolParam)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setCurrentSchoolKey(schoolParam);
        setSchoolInfo(data);
        updateSchoolDocumentMeta(data);
      })
      .catch(() => {
        setCurrentSchoolKey(schoolParam);
        setSchoolInfo(null);
      });

    fetch(`/api/public/classrooms?school=${encodeURIComponent(schoolParam)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Classroom[]) => {
        if (Array.isArray(data)) {
          const populatedClassrooms = data.filter(
            (classroom) => Number(classroom.student_count ?? 0) > 0
          );
          setClassrooms(populatedClassrooms);
          if (populatedClassrooms.length > 0) setStudentClassroom(populatedClassrooms[0].id);
        }
      })
      .catch(() => setClassrooms([]));

    fetch(`/api/public/teachers?school=${encodeURIComponent(schoolParam)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Teacher[]) => {
        if (Array.isArray(data)) {
          setTeachers(data);
          if (data.length > 0) setTeacherUsername(data[0].username);
        }
      })
      .catch(() => setTeachers([]));

    fetch(`/api/public/settings?school=${encodeURIComponent(schoolParam)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setStudentYear(data?.academic_year ?? "2568"))
      .catch(() => setStudentYear("2568"));

    fetch(`/api/public/home?school=${encodeURIComponent(schoolParam)}&tab=news`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.news)) setNews(data.news.slice(0, 2));
        if (Array.isArray(data.holidays)) {
          setHoliday(
            data.holidays.find(
              (h: HolidayItem) => !h.applies_to || h.applies_to === "all"
            ) ?? null
          );
        }
      })
      .catch(() => {});
  }, []);

  // Handle URL callback parameters and oauth redirects
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const google = params.get("google");
    const emailParam = params.get("linkEmail");
    const providerParam = params.get("provider");
    const sigParam = params.get("sig");

    // Clean the callback params but keep ?school= so later reads of the URL
    // (student list, login, social login) still resolve the same school.
    const schoolQuery = params.get("school");
    const cleanUrl = () =>
      window.history.replaceState(
        {},
        "",
        schoolQuery ? `/login?school=${encodeURIComponent(schoolQuery)}` : "/login"
      );

    if (emailParam && providerParam && sigParam) {
      cleanUrl();
      return;
    }

    if (error) {
      cleanUrl();
      return;
    }

    const redirectAfterLogin = () => {
      fetch("/api/me")
        .then((res) => (res.ok ? res.json() : null))
        .then((user) => {
          if (!user) return;
          setIsRedirecting(true);
          Swal.fire({
            title: "กำลังเตรียมข้อมูลระบบ...",
            text: "โปรดรอสักครู่ ระบบกำลังจัดเตรียมข้อมูลบัญชีของคุณ",
            allowOutsideClick: false,
            allowEscapeKey: false,
            didOpen: () => Swal.showLoading(),
          });
          if (user.role === "super_admin") router.push("/super-admin");
          else if (user.role === "admin") router.push("/admin");
          else if (user.role === "teacher") router.push("/teacher");
          else router.push("/student");
        });
    };

    if (google === "1") {
      cleanUrl();
      redirectAfterLogin();
    }

    if (params.get("line") === "1") {
      cleanUrl();
      redirectAfterLogin();
    }

    if (params.get("facebook") === "1") {
      cleanUrl();
      redirectAfterLogin();
    }
  }, [router]);

  // Social Login Triggers
  const triggerSocialLogin = (provider: "google" | "line" | "facebook") => {
    const school =
      new URLSearchParams(window.location.search).get("school") ||
      localStorage.getItem("selectedSchool") ||
      "main";
    document.cookie = "oauth_login_scope=school; path=/; max-age=600; SameSite=Lax";
    document.cookie = `oauth_school=${encodeURIComponent(school)}; path=/; max-age=600; SameSite=Lax`;
    signIn(provider, {
      callbackUrl: `/login?${provider}=1&school=${encodeURIComponent(school)}`,
    });
  };

  const handleGoogleLogin = () => triggerSocialLogin("google");
  const handleLineLogin = () => triggerSocialLogin("line");
  const handleFacebookLogin = () => triggerSocialLogin("facebook");

  // Student list load on classroom change
  useEffect(() => {
    if (!studentClassroom) return;
    const urlParams = new URLSearchParams(window.location.search);
    const schoolParam =
      urlParams.get("school") ||
      (typeof window !== "undefined" ? localStorage.getItem("selectedSchool") : null) ||
      "main";

    // Ignore responses that arrive after the classroom changed again.
    let ignore = false;

    fetch(
      `/api/public/students?classroomId=${studentClassroom}&school=${encodeURIComponent(schoolParam)}`
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => {
        if (ignore) return;
        // An error body ({ error }) must never end up in `students`.
        const list = Array.isArray(data) ? (data as Student[]) : [];
        setStudents(list);
        setStudentId(list.length > 0 ? list[0].student_id : "");
      })
      .catch(() => {
        if (ignore) return;
        setStudents([]);
        setStudentId("");
      });

    return () => {
      ignore = true;
    };
  }, [studentClassroom]);

  // Handle Form Submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setLoginError("");

    let username = "";
    let password = "";

    if (activeTab === "staff") {
      username = staffUsername;
      password = staffPassword;
    } else if (activeTab === "teacher") {
      username = teacherUsername;
      password = teacherPassword;
    } else {
      username = studentId;
      password = studentPassword;
    }

    try {
      if (linkEmail) {
        Swal.fire({
          title: "กำลังเชื่อมต่อบัญชี...",
          text: "ระบบกำลังผูกบัญชีเพื่อความสะดวกในการเข้าใช้งาน",
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          },
        });

        const linkRes = await fetch("/api/auth/link-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: linkEmail,
            provider: linkProvider,
            sig: linkSig,
            username,
            role: activeTab,
            password,
            school:
              new URLSearchParams(window.location.search).get("school") ||
              localStorage.getItem("selectedSchool") ||
              "main",
          }),
        });

        const linkData = await linkRes.json();
        if (!linkRes.ok) {
          throw new Error(linkData.error || "เกิดข้อผิดพลาดในการเชื่อมโยงบัญชี");
        }
      }

      const result = await signIn("credentials", {
        username,
        password,
        school:
          new URLSearchParams(window.location.search).get("school") ||
          localStorage.getItem("selectedSchool") ||
          "main",
        loginScope: "school",
        redirect: false,
      });

      if (result?.error) {
        throw new Error(result.error);
      }

      const res = await fetch("/api/me");
      if (!res.ok) throw new Error("ไม่พบบัญชีผู้ใช้งานในระบบ");
      const user = await res.json();

      try {
        localStorage.setItem(LAST_ROLE_KEY, activeTab);
      } catch {}

      setIsRedirecting(true);
      const isCoAdminUser = user.role === "teacher" && Boolean(user.is_co_admin);
      const roleLabel =
        user.role === "admin" || user.role === "super_admin"
          ? user.role === "super_admin"
            ? "ผู้ดูแลระบบสูงสุด (Super Admin)"
            : "บุคลากร / เจ้าหน้าที่"
          : isCoAdminUser
          ? "คุณครู (Co-admin)"
          : user.role === "teacher"
          ? "คุณครู"
          : "นักเรียน";

      Swal.fire({
        icon: "success",
        title: linkEmail ? "เชื่อมบัญชีและเข้าสู่ระบบสำเร็จ" : "เข้าสู่ระบบสำเร็จ",
        html: `
          <div class="flex flex-col items-center gap-3 mt-3">
            <div class="w-14 h-14 rounded-2xl bg-[#14201B] flex items-center justify-center text-white shadow-lg ring-4 ring-white/10">
              <svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div class="text-center">
              <p class="text-sm font-semibold text-slate-500 dark:text-slate-400">ยินดีต้อนรับเข้าสู่ระบบ</p>
              <p class="text-base font-bold text-slate-800 dark:text-slate-100 mt-0.5">${roleLabel}</p>
            </div>
          </div>
        `,
        text: "กำลังนำคุณเข้าสู่หน้าจัดการ...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
        showConfirmButton: false,
      });

      if (user.role === "super_admin") router.push("/super-admin");
      else if (user.role === "admin") router.push("/admin");
      else if (user.role === "teacher") router.push("/teacher");
      else router.push("/student");
    } catch (err: unknown) {
      setIsRedirecting(false);
      Swal.close();
      setLoginError(toFriendlyError(err, Boolean(linkEmail)));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const currentTab = TAB_CONFIG[activeTab];
  const resolvedSchoolKey = schoolInfo?.id || schoolInfo?.subdomain || currentSchoolKey;
  const websiteHref = `/home?school=${encodeURIComponent(currentSchoolKey)}`;
  const lastRoleLabel = lastRole ? TAB_CONFIG[lastRole].shortLabel : null;
  const primaryBtn =
    "flex h-[52px] w-full items-center justify-center gap-2 rounded-[10px] border-0 bg-[#14201B] dark:bg-slate-100 text-base font-bold text-white dark:text-slate-950 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed";

  const socialLogin = (
    <SocialLogin
      onGoogle={handleGoogleLogin}
      onLine={handleLineLogin}
      onFacebook={handleFacebookLogin}
    />
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F4] text-[#14201B] dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <header className={`h-14 shrink-0 border-b ${RULE}`}>
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between px-4 sm:px-8">
          <span className="text-[15px] font-bold tracking-wide">TDK IT</span>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <Link
              href="/"
              onClick={() => {
                try {
                  localStorage.removeItem("selectedSchool");
                } catch {}
              }}
              className="hover:underline"
            >
              เปลี่ยนโรงเรียน
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col lg:flex-row">
        {/* School identity (+ latest news and next holiday on desktop) */}
        <aside
          className={`flex flex-col gap-8 border-b ${RULE} px-4 py-6 sm:px-8 lg:w-[46%] lg:shrink-0 lg:border-b-0 lg:border-r lg:py-12 lg:pr-12`}
        >
          <div className="flex items-center gap-4">
            <SchoolLogo
              school={schoolInfo}
              schoolKey={resolvedSchoolKey}
              alt=""
              className="h-14 w-14 shrink-0 rounded-[10px] border border-[#A9B5AF] dark:border-slate-600 bg-white object-contain p-1 lg:h-[72px] lg:w-[72px]"
            />
            <div className="min-w-0">
              <h1 className="font-serif-thai text-[22px] font-bold leading-snug lg:text-[32px]">
                {schoolInfo?.name || "ระบบจัดการโรงเรียน"}
              </h1>
              <p className={`text-sm lg:text-[15px] ${MUTED}`}>
                {[schoolInfo?.name_en, `ปีการศึกษา ${studentYear}`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          {news.length > 0 && (
            <section className="hidden lg:block">
              <h2 className="mb-2 font-serif-thai text-xl font-bold">ข่าวล่าสุด</h2>
              <ul>
                {news.map((n) => {
                  const { day, month } = formatNewsDate(n.created_at);
                  return (
                    <li
                      key={n.id}
                      className={`flex items-center gap-4 border-t py-3.5 last:border-b ${RULE}`}
                    >
                      <div className="w-12 shrink-0 text-center font-serif-thai text-2xl font-bold leading-none">
                        {day}
                        <div className={`mt-1 font-sans text-xs font-medium ${MUTED}`}>{month}</div>
                      </div>
                      <span className="text-base">{n.title}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {holiday && (
            <section className="hidden space-y-1.5 lg:block">
              <p className={`text-[13px] font-semibold ${MUTED}`}>วันหยุดที่จะถึง</p>
              <p className="font-serif-thai text-lg font-semibold">
                {holiday.reason} · {formatHolidayDate(holiday.date)}
              </p>
            </section>
          )}

          <Link
            href={websiteHref}
            className="mt-auto hidden text-[15px] font-semibold hover:underline lg:inline-block"
          >
            ไปยังเว็บไซต์โรงเรียน →
          </Link>
        </aside>

        {/* Login */}
        <section className="flex flex-1 flex-col justify-center px-4 py-8 sm:px-8 lg:py-12 lg:pl-16 lg:pr-8">
          <div className="mx-auto w-full max-w-[460px] space-y-6 lg:mx-0">
            {linkEmail && (
              <div className="space-y-2.5 rounded-[10px] border border-[#A9B5AF] bg-white p-4 dark:border-slate-600 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    เชื่อมบัญชี {PROVIDER_NAMES[linkProvider.toLowerCase()] ?? linkProvider} กับบัญชีโรงเรียน
                  </span>
                </div>
                <p className={`text-sm leading-relaxed ${MUTED}`}>
                  อีเมล <strong className="break-all">{linkEmail}</strong> ยังไม่เคยเชื่อมกับบัญชีในระบบ
                  เลือกว่าคุณคือใคร แล้วกรอกรหัสผ่านของโรงเรียนหนึ่งครั้ง
                  ครั้งต่อไปจะเข้าด้วยบัญชีนี้ได้เลย
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLinkEmail("");
                    setLinkProvider("");
                    setLinkSig("");
                  }}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-sm font-bold text-amber-900 hover:bg-amber-500/25 dark:text-amber-200"
                >
                  ไม่เชื่อมตอนนี้
                </button>
              </div>
            )}

            {/* Mobile step 1: choose a role */}
            <div className={`${roleChosen ? "hidden" : "block"} space-y-4 lg:hidden`}>
              <h2 className="font-serif-thai text-[26px] font-bold">คุณคือใคร</h2>
              {LOGIN_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => chooseRole(tab)}
                  className="flex min-h-[80px] w-full items-center justify-between gap-3 rounded-[10px] border border-[#A9B5AF] bg-white px-5 text-left active:scale-[0.99] dark:border-slate-600 dark:bg-slate-900"
                >
                  <span>
                    <span className="block font-serif-thai text-xl font-bold">
                      {TAB_CONFIG[tab].label}
                    </span>
                    <span className={`block text-sm ${MUTED}`}>{TAB_CONFIG[tab].desc}</span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </button>
              ))}
              {lastRoleLabel && (
                <p className={`text-sm ${MUTED}`}>
                  ครั้งก่อนคุณเข้าในฐานะ{" "}
                  <b className="text-[#14201B] dark:text-slate-100">{lastRoleLabel}</b>
                </p>
              )}
              {!linkEmail && socialLogin}
              <Link href={websiteHref} className="inline-block text-[15px] font-semibold hover:underline">
                ไปยังเว็บไซต์โรงเรียน →
              </Link>
            </div>

            {/* Form: always on desktop, step 2 on mobile */}
            <div className={`${roleChosen ? "block" : "hidden"} space-y-6 lg:block`}>
              <button
                type="button"
                onClick={() => setRoleChosen(false)}
                className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[15px] font-semibold lg:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                เปลี่ยนบทบาท
              </button>

              <h2 className="font-serif-thai text-[26px] font-bold lg:text-[32px]">
                <span className="lg:hidden">เข้าสู่ระบบ{currentTab.label}</span>
                <span className="hidden lg:inline">เข้าสู่ระบบ</span>
              </h2>

              <div
                role="tablist"
                aria-label="เลือกบทบาทผู้ใช้งาน"
                className="hidden border-b border-[#A9B5AF] dark:border-slate-700 lg:flex"
              >
                {LOGIN_TABS.map((tab) => {
                  const isActive = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleTabChange(tab)}
                      className={`-mb-px h-12 flex-1 border-0 border-b-[3px] bg-transparent text-base ${
                        isActive
                          ? "border-[#14201B] font-bold text-[#14201B] dark:border-slate-100 dark:text-slate-100"
                          : `border-transparent font-medium ${MUTED} hover:text-[#14201B] dark:hover:text-slate-100`
                      }`}
                    >
                      {TAB_CONFIG[tab].shortLabel}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-4">
                  {activeTab === "student" && (
                    <>
                      <SelectField
                        id="login-classroom"
                        label="ห้องเรียน"
                        value={studentClassroom}
                        onChange={setStudentClassroom}
                      >
                        {classrooms.length === 0 ? (
                          <option value="" disabled>
                            ไม่มีข้อมูลห้องเรียน
                          </option>
                        ) : (
                          classrooms.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} {c.student_count ? `(${c.student_count} คน)` : ""}
                            </option>
                          ))
                        )}
                      </SelectField>
                      <SelectField
                        id="login-student"
                        label="ชื่อนักเรียน"
                        hint={`${students.length} คน`}
                        value={studentId}
                        onChange={setStudentId}
                      >
                        {students.length === 0 ? (
                          <option value="" disabled>
                            ไม่มีนักเรียนในชั้นนี้
                          </option>
                        ) : (
                          students.map((s) => (
                            <option key={s.id} value={s.student_id}>
                              {s.student_number ? `เลขที่ ${s.student_number} : ` : ""}
                              {s.name} ({s.student_id})
                            </option>
                          ))
                        )}
                      </SelectField>
                      <PasswordInput
                        value={studentPassword}
                        onChange={setStudentPassword}
                        show={showPassword}
                        onToggle={() => setShowPassword((prev) => !prev)}
                      />
                    </>
                  )}

                  {activeTab === "teacher" && (
                    <>
                      <SelectField
                        id="login-teacher"
                        label="ชื่อคุณครู"
                        hint={`${teachers.length} บัญชี`}
                        value={teacherUsername}
                        onChange={setTeacherUsername}
                      >
                        {teachers.length === 0 ? (
                          <option value="" disabled>
                            ไม่มีข้อมูลคุณครู
                          </option>
                        ) : (
                          teachers.map((t) => (
                            <option key={t.id} value={t.username}>
                              {t.username}
                            </option>
                          ))
                        )}
                      </SelectField>
                      <PasswordInput
                        value={teacherPassword}
                        onChange={setTeacherPassword}
                        show={showPassword}
                        onToggle={() => setShowPassword((prev) => !prev)}
                      />
                    </>
                  )}

                  {activeTab === "staff" && (
                    <>
                      <div className="space-y-1.5">
                        <label htmlFor="login-staff" className="text-sm font-semibold">
                          ชื่อผู้ใช้งาน (Username)
                        </label>
                        <input
                          id="login-staff"
                          type="text"
                          value={staffUsername}
                          onChange={(e) => setStaffUsername(e.target.value)}
                          placeholder="กรอกชื่อผู้ใช้ เช่น admin"
                          required
                          className={FIELD}
                        />
                      </div>
                      <PasswordInput
                        value={staffPassword}
                        onChange={setStaffPassword}
                        show={showPassword}
                        onToggle={() => setShowPassword((prev) => !prev)}
                      />
                    </>
                  )}
                </div>

                {loginError && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-[10px] border border-red-300 bg-red-50 p-3 text-sm leading-relaxed text-red-900 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{loginError}</span>
                  </p>
                )}

                <button type="submit" disabled={isRedirecting || isSubmitting} aria-busy={isRedirecting || isSubmitting} className={primaryBtn}>
                  {isRedirecting || isSubmitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white dark:border-slate-950/30 dark:border-t-slate-950" />
                      <span>กำลังเข้าสู่ระบบ...</span>
                    </>
                  ) : (
                    <span>{linkEmail ? "เชื่อมบัญชีและเข้าสู่ระบบ" : "เข้าสู่ระบบ"}</span>
                  )}
                </button>
              </form>

              {!linkEmail && socialLogin}

              <p className={`text-[13px] leading-relaxed ${MUTED}`}>
                หากพบปัญหาในการเข้าสู่ระบบ กรุณาติดต่อคุณครูประจำชั้นหรือผู้ดูแลระบบโรงเรียน
              </p>
              <Link
                href={websiteHref}
                className="inline-block text-[15px] font-semibold hover:underline lg:hidden"
              >
                ไปยังเว็บไซต์โรงเรียน →
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Guest Chat Widget */}
      <GuestChatWidget />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#eef2f7] dark:bg-[#161c28]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-9 h-9 border-3 border-indigo-500/20 border-t-indigo-600 dark:border-t-indigo-400 rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              กำลังโหลดหน้าเข้าสู่ระบบ...
            </p>
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
