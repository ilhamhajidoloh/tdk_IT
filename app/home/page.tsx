"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeftRight, Check, ChevronRight, Link2, Mail, Menu, RefreshCw, X } from "lucide-react";
import GuestChatWidget from "../components/GuestChatWidget";
import ThemeToggle from "../components/ThemeToggle";
import SchoolMonthCalendar from "../components/SchoolMonthCalendar";
import { useDialogA11y } from "../components/useDialogA11y";
import { SchoolLogo, updateSchoolDocumentMeta } from "../components/SchoolBrand";
import { formatThaiDate } from "../lib/format";
import { addDays, todayStr } from "../lib/duty";

// ==========================================
// TYPE DEFINITIONS (API Logic Preserved)
// ==========================================

interface NewsItem {
  id: string;
  title: string;
  content: string;
  created_at: string;
  target_audience?: "all" | "admin" | "teacher" | "student";
}

interface HolidayItem {
  id: string;
  date: string;
  reason: string;
  applies_to?: "all" | "teachers" | "cooks";
}

interface TeacherMember {
  id: string;
  username: string;
}

interface CookMember {
  id: string;
  name: string;
}

interface TeacherDutyGroup {
  id: string;
  name: string;
  weekStart: string;
  weekEnd: string;
  members: TeacherMember[];
  allDaysClosed?: boolean;
}

interface CookDayEntry {
  date: string;
  id: string;
  name: string;
  members: CookMember[];
}

interface HomeData {
  news: NewsItem[];
  holidays: HolidayItem[];
  teacherDuty: {
    current: TeacherDutyGroup | null;
    currentWeekClosed: boolean;
    forecast: TeacherDutyGroup[];
  };
  cookDuty: {
    weekStart: string;
    weekEnd: string;
    currentWeekClosed: boolean;
    thisWeek: CookDayEntry[];
    today: CookDayEntry | null;
    forecast: CookDayEntry[];
  };
}

interface EnabledModules {
  news?: boolean;
  duty?: boolean;
  attendance?: boolean;
  evaluations?: boolean;
  correspondence?: boolean;
  grades?: boolean;
  schedule?: boolean;
}

interface SchoolInfo {
  id: string;
  name: string;
  name_en?: string;
  subdomain: string;
  logo_url?: string;
  logo_drive_file_id?: string;
  address?: string;
  phone?: string;
  email?: string;
  enabled_modules?: EnabledModules;
}

type HomeSubTab = "news" | "duty" | "info";

const CACHE_MAX_AGE_MS = 10 * 60 * 1000;
function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { at, value } = JSON.parse(raw);
    return Date.now() - at < CACHE_MAX_AGE_MS ? (value as T) : null;
  } catch {
    return null;
  }
}
function writeCache(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
  } catch {}
}

// ==========================================
// THAI DATE HELPERS & DAY COLOURS
// ==========================================

const THAI_WEEKDAYS = ["วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"];
const THAI_WEEKDAY_ABBR = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const THAI_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

// Traditional Thai colour of each weekday (0 = Sunday); used only as small dots.
const THAI_DAY_DOTS: Record<number, string> = {
  0: "#C8102E",
  1: "#F6C90E",
  2: "#F49AC1",
  3: "#1E7A45",
  4: "#F28C28",
  5: "#6FB3E8",
  6: "#6B3FA0",
};

function parseYmd(dateStr: string) {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  return { y, m, d };
}

function dayIndex(dateStr: string): number {
  if (!dateStr) return 0;
  const { y, m, d } = parseYmd(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function getDayNumber(dateStr: string): string {
  return dateStr ? String(parseYmd(dateStr).d) : "";
}

function formatShortDate(dateStr: string): string {
  const { m, d } = parseYmd(dateStr);
  return `${d} ${THAI_MONTHS_SHORT[m - 1]}`;
}

function formatShortRange(start: string, end: string): string {
  const a = parseYmd(start);
  const b = parseYmd(end);
  if (a.m === b.m && a.y === b.y) return `${a.d}–${b.d} ${THAI_MONTHS_SHORT[a.m - 1]}`;
  return `${a.d} ${THAI_MONTHS_SHORT[a.m - 1]} – ${b.d} ${THAI_MONTHS_SHORT[b.m - 1]}`;
}

function bangkokDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

function getRelativeDayLabel(dateStr: string, today: string): string | null {
  const a = parseYmd(dateStr);
  const b = parseYmd(today);
  const diff = Math.round(
    (Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / (24 * 3600 * 1000)
  );
  if (diff === 0) return "วันนี้";
  if (diff === 1) return "พรุ่งนี้";
  if (diff > 1 && diff <= 7) return `อีก ${diff} วัน`;
  if (diff > 7 && diff <= 30) return `อีก ${Math.round(diff / 7)} สัปดาห์`;
  return null;
}

function isWithinWeek(today: string, start?: string | null, end?: string | null): boolean {
  if (!start || !end) return false;
  const t = today.slice(0, 10);
  return start.slice(0, 10) <= t && t <= end.slice(0, 10);
}

// ==========================================
// SHARED STYLE TOKENS
// ==========================================

const MUTED = "text-[#4A5751] dark:text-slate-400";
const RULE = "border-[#DCE3DF] dark:border-slate-800";
const LINK_BTN = `min-h-11 ${MUTED} font-medium hover:text-[#14201B] dark:hover:text-white`;
const OUTLINE_BTN =
  "min-h-11 rounded-lg border border-[#7A8A82] dark:border-slate-500 px-4 py-2 text-sm font-semibold hover:bg-[#F3F5F4] dark:hover:bg-slate-800 transition-colors";

function PanelTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="border-b-2 border-[#14201B] dark:border-slate-200 pb-3">
      <h2 className="font-serif-thai text-2xl font-bold">{title}</h2>
      {sub && <p className={`mt-0.5 text-sm ${MUTED}`}>{sub}</p>}
    </div>
  );
}

// ==========================================
// NEWS MODAL
// ==========================================

function NewsDetailModal({ item, onClose }: { item: NewsItem | null; onClose: () => void }) {
  const panelRef = useDialogA11y<HTMLDivElement>(!!item, onClose);
  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm motion-backdrop-in"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        tabIndex={-1}
        className="focus:outline-none bg-white dark:bg-slate-900 text-[#14201B] dark:text-slate-100 rounded-t-2xl sm:rounded-[10px] shadow-2xl border border-[#DCE3DF] dark:border-slate-800 w-full max-w-2xl overflow-hidden max-h-[85vh] flex flex-col motion-sheet-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`relative border-b ${RULE} p-5 sm:p-6`}>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-lg text-[#4A5751] hover:bg-[#F3F5F4] dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
          <p className={`text-sm font-medium ${MUTED}`}>{formatThaiDate(item.created_at)}</p>
          <h3 className="mt-1 pr-10 font-serif-thai text-xl sm:text-2xl font-bold leading-snug">{item.title}</h3>
        </div>

        <div className="overflow-y-auto p-5 sm:p-8">
          <p className="whitespace-pre-line text-base leading-relaxed text-[#2E3A35] dark:text-slate-300">
            {item.content}
          </p>
        </div>

        <div className={`flex justify-end border-t ${RULE} p-4`}>
          <button type="button" onClick={onClose} className={`w-full sm:w-auto ${OUTLINE_BTN}`}>
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// NEXT-WEEK DUTY MODAL (names are shown only on request)
// ==========================================

type ForecastModalState =
  | { type: "teacher"; entry: TeacherDutyGroup }
  | { type: "cook"; entry: CookDayEntry }
  | null;

function ForecastDetailModal({ state, onClose }: { state: ForecastModalState; onClose: () => void }) {
  const panelRef = useDialogA11y<HTMLDivElement>(!!state, onClose);

  if (!state) return null;

  const isTeacher = state.type === "teacher";
  const names = isTeacher
    ? state.entry.members.map((m) => m.username)
    : state.entry.members.map((m) => m.name);
  const kicker = isTeacher ? "เวรครูสัปดาห์ถัดไป" : "เวรแม่ครัวสัปดาห์ถัดไป";
  const title = isTeacher
    ? state.entry.name
    : `${THAI_WEEKDAYS[dayIndex(state.entry.date)]}ที่ ${formatShortDate(state.entry.date)}`;
  const subtitle = isTeacher
    ? formatShortRange(state.entry.weekStart, state.entry.weekEnd)
    : state.entry.name;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm motion-backdrop-in"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${kicker}: ${title}`}
        tabIndex={-1}
        className="focus:outline-none bg-white dark:bg-slate-900 text-[#14201B] dark:text-slate-100 rounded-t-2xl sm:rounded-[10px] shadow-2xl border border-[#DCE3DF] dark:border-slate-800 w-full max-w-md overflow-hidden max-h-[85vh] flex flex-col motion-sheet-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`relative border-b ${RULE} p-5 sm:p-6`}>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-lg text-[#4A5751] hover:bg-[#F3F5F4] dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
          <p className={`text-sm font-medium ${MUTED}`}>{kicker}</p>
          <h3 className="mt-1 pr-10 font-serif-thai text-xl font-bold leading-snug">{title}</h3>
          <p className={`mt-0.5 text-[15px] ${MUTED}`}>{subtitle}</p>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          <p className={`mb-1.5 text-sm font-semibold ${MUTED}`}>รายชื่อผู้ปฏิบัติหน้าที่ ({names.length} ท่าน)</p>
          {names.length > 0 ? (
            <ul className={`border-b ${RULE}`}>
              {names.map((n, i) => (
                <li key={`${n}-${i}`} className={`border-t ${RULE} py-2.5`}>{n}</li>
              ))}
            </ul>
          ) : (
            <p className={`border-y ${RULE} py-3 ${MUTED}`}>ยังไม่ได้ระบุรายชื่อ</p>
          )}
        </div>

        <div className={`flex justify-end border-t ${RULE} p-4`}>
          <button type="button" onClick={onClose} className={`w-full sm:w-auto ${OUTLINE_BTN}`}>
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

function SchoolHomeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const schoolParam = searchParams.get("school")?.trim();

  useEffect(() => {
    if (!schoolParam) {
      const savedSchool = localStorage.getItem("selectedSchool")?.trim();
      router.replace(savedSchool ? `/home?school=${encodeURIComponent(savedSchool)}` : "/");
    }
  }, [router, schoolParam]);

  if (!schoolParam) return null;
  return <SchoolHomeForSchool schoolParam={schoolParam} />;
}

function SchoolHomeForSchool({ schoolParam }: { schoolParam: string }) {
  const router = useRouter();
  const changingSchool = useRef(false);

  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  const [data, setData] = useState<HomeData | null>(null);
  // Counts shown in the header stats stay put while the tabs switch.
  const [summary, setSummary] = useState<{ news: number; holidays: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [schoolReady, setSchoolReady] = useState(false);
  const [activeTab, setActiveTab] = useState<HomeSubTab>("news");
  const [newsDetailModal, setNewsDetailModal] = useState<NewsItem | null>(null);
  const [forecastModal, setForecastModal] = useState<ForecastModalState>(null);
  const [newsSearch, setNewsSearch] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const leaveUnknownSchool = (cacheKeys: string[]) => {
    changingSchool.current = true;
    localStorage.removeItem("selectedSchool");
    try {
      cacheKeys.forEach((key) => sessionStorage.removeItem(key));
    } catch {}
    router.replace("/");
  };

  const summarize = (d: HomeData) => ({
    news: d.news.filter((n) => !n.target_audience || n.target_audience === "all").length,
    holidays: d.holidays.length,
  });

  // 1. School info. A cached copy shows at once while the fresh one loads.
  // State is only set from callbacks, never synchronously in the effect body.
  useEffect(() => {
    let cancelled = false;
    const cacheKey = `school-info:${schoolParam}`;
    const cached = readCache<SchoolInfo>(cacheKey);
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (cached) {
        setSchoolInfo(cached);
        setSchoolReady(true);
        localStorage.setItem("selectedSchool", cached.subdomain);
        updateSchoolDocumentMeta(cached);
      } else {
        setSchoolInfo(null);
        setSchoolReady(false);
      }
    });
    fetch(`/api/public/schools/${encodeURIComponent(schoolParam)}`)
      .then(async (r) => {
        if (r.status === 404) return { notFound: true as const, school: null };
        if (!r.ok) return { notFound: false as const, school: null };
        const school = await r.json();
        return { notFound: !school, school };
      })
      .then(({ notFound, school }) => {
        if (cancelled || changingSchool.current) return;
        if (notFound) {
          leaveUnknownSchool([
            cacheKey,
            `home-data:${schoolParam}:news`,
            `home-data:${schoolParam}:duty`,
          ]);
          return;
        }
        if (!school) return;
        setSchoolInfo(school);
        setSchoolReady(true);
        writeCache(cacheKey, school);
        localStorage.setItem("selectedSchool", school.subdomain);
        updateSchoolDocumentMeta(school);
      })
      .catch((err) => {
        console.error("Error fetching school information:", err);
        if (!cancelled && !cached) router.replace("/");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolParam, router]);

  // 2. Tab data. The duty tab runs the heavier rotation query, so it is only
  // requested when a visitor opens it.
  useEffect(() => {
    if (activeTab === "info") return;
    let cancelled = false;
    const cacheKey = `home-data:${schoolParam}:${activeTab}`;
    const cached = readCache<HomeData>(cacheKey);
    Promise.resolve().then(() => {
      if (cancelled) return;
      setData(cached);
      setLoading(!cached);
      if (cached) setSummary(summarize(cached));
    });
    fetch(`/api/public/home?school=${encodeURIComponent(schoolParam)}&tab=${activeTab}`)
      .then(async (r) => {
        if (r.status === 404) return { notFound: true as const, homeData: null };
        if (!r.ok) return { notFound: false as const, homeData: null };
        return { notFound: false as const, homeData: (await r.json()) as HomeData };
      })
      .then(({ notFound, homeData }) => {
        if (cancelled || changingSchool.current) return;
        if (notFound) {
          leaveUnknownSchool([`school-info:${schoolParam}`, cacheKey]);
          return;
        }
        if (!homeData) return;
        setData(homeData);
        setSummary(summarize(homeData));
        writeCache(cacheKey, homeData);
      })
      .catch((err) => console.error("Error fetching school home data:", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, schoolParam, router]);

  const changeSchool = () => {
    changingSchool.current = true;
    localStorage.removeItem("selectedSchool");
    router.push("/");
  };

  const copySchoolUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (!schoolReady || !schoolInfo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white dark:bg-slate-950">
        <RefreshCw className="h-6 w-6 animate-spin text-[#4A5751] dark:text-slate-400" aria-hidden="true" />
        <p className={`text-sm font-semibold ${MUTED}`}>กำลังตรวจสอบข้อมูลโรงเรียน…</p>
      </div>
    );
  }

  // ----- derived values for the render below -----
  const today = todayStr();
  const todayIdx = dayIndex(today);
  const loginHref = `/login?school=${encodeURIComponent(schoolParam)}`;
  const newsEnabled = schoolInfo.enabled_modules?.news !== false;
  const dutyEnabled = schoolInfo.enabled_modules?.duty !== false;

  const publicNews = (data?.news ?? []).filter(
    (item) => !item.target_audience || item.target_audience === "all"
  );
  const q = newsSearch.trim().toLowerCase();
  const filteredNews = q
    ? publicNews.filter((item) => item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q))
    : publicNews;
  const holidays = data?.holidays ?? [];

  // Teacher duty. The API rolls to next week after the last school day, so the
  // label follows the real dates.
  const teacher = data?.teacherDuty;
  const teacherCurrent = teacher?.current ?? null;
  const teacherIsThisWeek = isWithinWeek(today, teacherCurrent?.weekStart, teacherCurrent?.weekEnd);
  const teacherNextWeeks = (teacher?.forecast ?? []).slice(0, 3);

  // Cook duty. Names are shown for the current week only; the following week
  // lists group names without people. When the API has already rolled over to
  // next week, that week is shown as "next week" (no names) as well.
  const cook = data?.cookDuty;
  const cookIsThisWeek = isWithinWeek(today, cook?.weekStart, cook?.weekEnd);
  let cookNextStart = "";
  let cookNextEnd = "";
  let cookNextEntries: CookDayEntry[] = [];
  if (cook) {
    if (cookIsThisWeek) {
      cookNextStart = addDays(cook.weekEnd.slice(0, 10), 1);
      cookNextEnd = addDays(cookNextStart, 6);
      cookNextEntries = (cook.forecast ?? []).filter(
        (e) => e.date.slice(0, 10) >= cookNextStart && e.date.slice(0, 10) <= cookNextEnd
      );
    } else {
      cookNextStart = cook.weekStart.slice(0, 10);
      cookNextEnd = cook.weekEnd.slice(0, 10);
      cookNextEntries = cook.thisWeek ?? [];
    }
  }
  const cookNames = (entry: CookDayEntry) => entry.members.map((m) => m.name).join(" · ");

  const tabClass = (tab: HomeSubTab) =>
    `flex-none whitespace-nowrap border-b-[3px] px-5 py-3.5 text-base transition-colors ${
      activeTab === tab
        ? "border-[#14201B] dark:border-slate-100 font-bold text-[#14201B] dark:text-white"
        : `border-transparent font-medium ${MUTED} hover:text-[#14201B] dark:hover:text-white`
    }`;

  const tabOrder: HomeSubTab[] = [
    ...(newsEnabled ? (["news"] as const) : []),
    ...(dutyEnabled ? (["duty"] as const) : []),
    "info",
  ];
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const i = tabOrder.indexOf(activeTab);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % tabOrder.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabOrder.length) % tabOrder.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabOrder.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setActiveTab(tabOrder[next]);
    document.getElementById(`school-home-tab-${tabOrder[next]}`)?.focus();
  };
  const tabProps = (tab: HomeSubTab) => ({
    type: "button" as const,
    role: "tab" as const,
    id: `school-home-tab-${tab}`,
    "aria-selected": activeTab === tab,
    "aria-controls": "school-home-panel",
    // If the saved tab is disabled for this school, keep the first tab reachable.
    tabIndex: (tabOrder.includes(activeTab) ? activeTab : tabOrder[0]) === tab ? 0 : -1,
    onClick: () => setActiveTab(tab),
    onKeyDown: onTabKeyDown,
    className: tabClass(tab),
  });

  const skeleton = (
    <div className="animate-pulse space-y-3" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-14 rounded-lg bg-[#F3F5F4] dark:bg-slate-800" />
      ))}
    </div>
  );

  const statCell = "flex flex-col-reverse px-3 sm:px-5 py-2.5 sm:py-3.5 min-w-0 sm:min-w-[5.5rem]";

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#14201B] dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <a
        href="#school-home-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-[#14201B] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white dark:focus:bg-slate-100 dark:focus:text-slate-950 dark:focus:ring-slate-950"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>
      {/* Header */}
      <header className={`sticky top-0 z-30 border-b ${RULE} bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm`}>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 py-2.5 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <SchoolLogo
              school={schoolInfo}
              schoolKey={schoolParam}
              alt=""
              className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg border border-[#DCE3DF] dark:border-slate-700 bg-white"
            />
            <span className="truncate text-[15px] sm:text-[17px] font-semibold">{schoolInfo.name}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3 md:gap-5 text-sm sm:text-[15px]">
            <button type="button" onClick={copySchoolUrl} className={`hidden md:inline-flex items-center whitespace-nowrap ${LINK_BTN}`}>
              {copiedLink ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
            </button>
            <button type="button" onClick={changeSchool} className={`hidden md:inline-flex items-center whitespace-nowrap ${LINK_BTN}`}>
              เปลี่ยนโรงเรียน
            </button>
            <Link href="/about" className={`hidden md:inline-flex items-center whitespace-nowrap ${LINK_BTN}`}>
              ติดต่อผู้พัฒนา
            </Link>
            <ThemeToggle className="h-11 w-11" />
            <Link
              href={loginHref}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-[#14201B] dark:bg-slate-100 px-3.5 py-1.5 sm:px-5 sm:py-2 font-semibold text-white dark:text-slate-950 hover:opacity-90 transition-opacity"
            >
              เข้าสู่ระบบ
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="school-home-mobile-menu"
              aria-label={mobileMenuOpen ? "ปิดเมนู" : "เปิดเมนูเพิ่มเติม"}
              className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE3DF] dark:border-slate-700 text-[#4A5751] dark:text-slate-300 hover:bg-[#F3F5F4] dark:hover:bg-slate-800 transition-colors"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div
            id="school-home-mobile-menu"
            className={`motion-panel-in md:hidden border-t ${RULE} bg-white dark:bg-slate-950 px-4 py-2.5`}
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1">
              <button
                type="button"
                onClick={copySchoolUrl}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-[#14201B] dark:text-slate-100 hover:bg-[#F3F5F4] dark:hover:bg-slate-900 transition-colors"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Link2 className="h-4 w-4 shrink-0 text-[#4A5751] dark:text-slate-400" />
                )}
                <span>{copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์หน้าโรงเรียน"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  changeSchool();
                }}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-[#14201B] dark:text-slate-100 hover:bg-[#F3F5F4] dark:hover:bg-slate-900 transition-colors"
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-[#4A5751] dark:text-slate-400" />
                <span>เปลี่ยนโรงเรียน</span>
              </button>
              <Link
                href="/about"
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] font-medium text-[#14201B] dark:text-slate-100 hover:bg-[#F3F5F4] dark:hover:bg-slate-900 transition-colors"
              >
                <Mail className="h-4 w-4 shrink-0 text-[#4A5751] dark:text-slate-400" />
                <span>ติดต่อผู้พัฒนา</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* School profile + stats */}
      <section className={`border-b ${RULE} bg-[#F3F5F4] dark:bg-slate-900/50`}>
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-5 sm:gap-y-7 px-4 sm:px-8 py-5 sm:py-8">
          <div className="flex min-w-0 w-full lg:w-auto lg:flex-[1_1_28rem] items-center gap-4 sm:gap-6">
            <span className="grid h-16 w-16 sm:h-24 sm:w-24 shrink-0 place-items-center rounded-[14px] border border-[#C9D2CE] dark:border-slate-700 bg-white dark:bg-slate-800">
              <SchoolLogo
                school={schoolInfo}
                schoolKey={schoolParam}
                alt={schoolInfo.name}
                className="h-12 w-12 sm:h-[4.5rem] sm:w-[4.5rem] rounded-full"
              />
            </span>
            <div className="min-w-0">
              <h1 className="font-serif-thai text-2xl sm:text-4xl font-bold leading-snug break-words">{schoolInfo.name}</h1>
              {schoolInfo.name_en && <p className={`text-sm sm:text-base ${MUTED}`}>{schoolInfo.name_en}</p>}
              {(schoolInfo.address || schoolInfo.phone) && (
                <p className={`mt-1.5 sm:mt-2 text-sm sm:text-[15px] ${MUTED}`}>
                  {schoolInfo.address}
                  {schoolInfo.address && schoolInfo.phone ? " · " : ""}
                  {schoolInfo.phone && `โทร ${schoolInfo.phone}`}
                </p>
              )}
            </div>
          </div>

          <dl className={`grid w-full sm:w-auto ${newsEnabled ? "grid-cols-3" : "grid-cols-1"} overflow-hidden rounded-[10px] border border-[#C9D2CE] dark:border-slate-700 bg-white dark:bg-slate-900`}>
            {newsEnabled && (
              <div className={statCell}>
                <dd className="font-serif-thai text-xl sm:text-[28px] font-bold leading-tight">{summary ? summary.news : "—"}</dd>
                <dt className={`text-xs sm:text-sm ${MUTED}`}>ข่าวล่าสุด</dt>
              </div>
            )}
            {newsEnabled && (
              <div className={`${statCell} border-l ${RULE}`}>
                <dd className="font-serif-thai text-xl sm:text-[28px] font-bold leading-tight">{summary ? summary.holidays : "—"}</dd>
                <dt className={`text-xs sm:text-sm ${MUTED}`}>วันหยุดข้างหน้า</dt>
              </div>
            )}
            <div className={`${statCell} ${newsEnabled ? `border-l ${RULE}` : ""}`}>
              <dd className="font-serif-thai text-xl sm:text-[28px] font-bold leading-tight whitespace-nowrap">{formatShortDate(today)}</dd>
              <dt className={`text-xs sm:text-sm ${MUTED} truncate`}>{THAI_WEEKDAYS[todayIdx]}</dt>
            </div>
          </dl>
        </div>
      </section>

      {/* Tabs */}
      <div className={`border-b ${RULE}`}>
        <div role="tablist" aria-label="เมนูหน้าโรงเรียน" className="mx-auto flex w-full max-w-6xl overflow-x-auto px-4 sm:px-8">
          {newsEnabled && (
            <button {...tabProps("news")}>
              ข่าวสารและวันหยุด
            </button>
          )}
          {dutyEnabled && (
            <button {...tabProps("duty")}>
              ตารางเวร
            </button>
          )}
          <button {...tabProps("info")}>
            ข้อมูลโรงเรียน
          </button>
        </div>
      </div>

      <main id="school-home-main" tabIndex={-1} className="focus:outline-none mx-auto w-full max-w-6xl flex-1 px-4 sm:px-8 pt-8 pb-14">
        <div key={activeTab} role="tabpanel" id="school-home-panel" aria-labelledby={`school-home-tab-${activeTab}`} tabIndex={0} className="motion-panel-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14201B]/40 dark:focus-visible:ring-slate-300/50 rounded-lg">
        {/* ---------- NEWS ---------- */}
        {activeTab === "news" && (
          loading ? (
            skeleton
          ) : (
            <>
              <SchoolMonthCalendar schoolId={schoolInfo.id} holidays={holidays} today={today} />

              <div className="mt-9 flex flex-wrap items-start gap-x-12 gap-y-9">
                <section aria-label="ข่าวประชาสัมพันธ์" className="min-w-0 flex-[999_1_35rem]">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b-2 border-[#14201B] dark:border-slate-200 pb-3">
                    <h2 className="font-serif-thai text-2xl font-bold">ข่าวประชาสัมพันธ์</h2>
                    <label className="min-w-48 flex-[0_1_16rem]">
                      <span className="sr-only">ค้นหาข่าว</span>
                      <input
                        type="search"
                        value={newsSearch}
                        onChange={(e) => setNewsSearch(e.target.value)}
                        placeholder="ค้นหาข่าว"
                        className="h-11 w-full rounded-lg border border-[#7A8A82] dark:border-slate-500 bg-white dark:bg-slate-900 px-3 text-[15px] placeholder:text-[#6B7A73] dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#14201B]/25 dark:focus:ring-slate-300/30"
                      />
                    </label>
                  </div>

                  {filteredNews.length > 0 ? (
                    filteredNews.map((item) => {
                      const date = bangkokDate(item.created_at);
                      const { m } = parseYmd(date);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setNewsDetailModal(item)}
                          className={`group flex w-full gap-5 border-b ${RULE} py-[18px] text-left`}
                        >
                          <span className="w-14 shrink-0 text-center">
                            <span className="block font-serif-thai text-[28px] font-bold leading-[1.15]">{getDayNumber(date)}</span>
                            <span className={`block text-sm ${MUTED}`}>{THAI_MONTHS_SHORT[m - 1]}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-lg font-semibold leading-snug group-hover:underline underline-offset-4">
                              {item.title}
                            </span>
                            <span className={`mt-0.5 line-clamp-2 block text-[15px] ${MUTED}`}>{item.content}</span>
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <p className={`border-b ${RULE} py-7 ${MUTED}`}>
                      {newsSearch ? `ไม่พบข่าวที่ตรงกับ "${newsSearch}"` : "ยังไม่มีข่าวประชาสัมพันธ์ในขณะนี้"}
                    </p>
                  )}
                </section>

                <section aria-label="วันหยุด" className="min-w-0 flex-[1_1_17.5rem]">
                  <PanelTitle title="วันหยุดและวันสำคัญ" />
                  {holidays.length > 0 ? (
                    holidays.slice(0, 8).map((h) => {
                      const rel = getRelativeDayLabel(h.date, today);
                      const { m } = parseYmd(h.date);
                      return (
                        <div key={h.id} className={`flex gap-4 border-b ${RULE} py-3.5`}>
                          <span className="w-12 shrink-0 text-center">
                            <span className="block font-serif-thai text-2xl font-bold leading-tight">{getDayNumber(h.date)}</span>
                            <span className={`block text-sm ${MUTED}`}>{THAI_MONTHS_SHORT[m - 1]}</span>
                          </span>
                          <span className="min-w-0">
                            <span className="block font-semibold">{h.reason}</span>
                            <span className={`flex items-center gap-2 text-sm ${MUTED}`}>
                              <span
                                className="h-[9px] w-[9px] shrink-0 rounded-full ring-1 ring-black/20"
                                style={{ backgroundColor: THAI_DAY_DOTS[dayIndex(h.date)] }}
                                aria-hidden="true"
                              />
                              {THAI_WEEKDAYS[dayIndex(h.date)]}
                              {rel && ` · ${rel}`}
                              {h.applies_to === "teachers" && " · เฉพาะครู"}
                              {h.applies_to === "cooks" && " · เฉพาะแม่ครัว"}
                            </span>
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <p className={`border-b ${RULE} py-7 ${MUTED}`}>ไม่มีวันหยุดที่จะถึง</p>
                  )}
                </section>
              </div>
            </>
          )
        )}

        {/* ---------- DUTY ---------- */}
        {activeTab === "duty" && (
          loading ? (
            skeleton
          ) : (
            <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
              {/* Teacher duty */}
              <section aria-label="เวรครู" className="min-w-0 flex-[1_1_22rem]">
                <PanelTitle
                  title="เวรครูประจำสัปดาห์"
                  sub={
                    teacherCurrent && !teacher?.currentWeekClosed
                      ? `${formatShortRange(teacherCurrent.weekStart, teacherCurrent.weekEnd)}${teacherIsThisWeek ? "" : " (สัปดาห์หน้า)"}`
                      : undefined
                  }
                />
                {teacher?.currentWeekClosed ? (
                  <div className={`border-b ${RULE} py-6`}>
                    <p className="font-semibold">สัปดาห์นี้งดเวรปฏิบัติหน้าที่</p>
                    <p className={`text-sm ${MUTED}`}>เนื่องจากเป็นช่วงวันหยุดหรือกิจกรรมพิเศษ</p>
                  </div>
                ) : teacherCurrent ? (
                  <>
                    <p className="pb-1.5 pt-4 font-serif-thai text-[22px] font-bold">{teacherCurrent.name}</p>
                    {teacherCurrent.members.length > 0 ? (
                      <ul className={`border-b ${RULE}`}>
                        {teacherCurrent.members.map((m) => (
                          <li key={m.id} className={`border-t ${RULE} py-2.5`}>{m.username}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className={`border-y ${RULE} py-2.5 ${MUTED}`}>ยังไม่ได้ระบุรายชื่อ</p>
                    )}
                    {teacherNextWeeks.length > 0 && (
                      <>
                        <h3 className="mt-6 text-base font-bold">สัปดาห์ถัดไป</h3>
                        <div className={`mt-1.5 border-b ${RULE}`}>
                          {teacherNextWeeks.map((f) => (
                            <button
                              key={f.id + f.weekStart}
                              type="button"
                              onClick={() => setForecastModal({ type: "teacher", entry: f })}
                              className={`group flex w-full items-center gap-4 border-t ${RULE} min-h-11 py-2.5 text-left hover:bg-[#F3F5F4] dark:hover:bg-slate-900`}
                            >
                              <span className="flex-1 group-hover:underline underline-offset-4">{f.name}</span>
                              <span className={MUTED}>{formatShortRange(f.weekStart, f.weekEnd)}</span>
                              <ChevronRight className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                        <p className={`mt-2.5 text-sm ${MUTED}`}>กดที่สัปดาห์เพื่อดูรายชื่อครู</p>
                      </>
                    )}
                  </>
                ) : (
                  <div className={`border-b ${RULE} py-6`}>
                    <p className="font-semibold">ไม่มีข้อมูลตารางเวรครู</p>
                    <p className={`text-sm ${MUTED}`}>ระบบจะแสดงข้อมูลเมื่อมีการจัดตารางเวร</p>
                  </div>
                )}
              </section>

              {/* Cook duty */}
              <section aria-label="เวรแม่ครัว" className="min-w-0 flex-[1_1_22rem]">
                <PanelTitle
                  title="เวรแม่ครัวประจำวัน"
                  sub={
                    cook && cookIsThisWeek && !cook.currentWeekClosed
                      ? `สัปดาห์ปัจจุบัน ${formatShortRange(cook.weekStart, cook.weekEnd)}`
                      : undefined
                  }
                />
                {cook?.currentWeekClosed ? (
                  <div className={`border-b ${RULE} py-6`}>
                    <p className="font-semibold">สัปดาห์นี้งดเวรแม่ครัว</p>
                    <p className={`text-sm ${MUTED}`}>เนื่องจากเป็นช่วงวันหยุดหรือกิจกรรมพิเศษ</p>
                  </div>
                ) : cook && cook.thisWeek.length > 0 ? (
                  <>
                    {cookIsThisWeek ? (
                      <div>
                        {cook.thisWeek.map((entry) => {
                          const idx = dayIndex(entry.date);
                          const isToday = entry.date.slice(0, 10) === today;
                          const closed = !entry.name;
                          return (
                            <div
                              key={entry.date}
                              className={`border-b ${RULE} py-3 ${isToday ? "bg-[#F3F5F4] dark:bg-slate-900" : ""}`}
                            >
                              <p className={`flex items-center gap-3 ${isToday ? "font-bold" : ""}`}>
                                <span
                                  className="h-[11px] w-[11px] shrink-0 rounded-full ring-1 ring-black/20"
                                  style={{ backgroundColor: THAI_DAY_DOTS[idx] }}
                                  aria-hidden="true"
                                />
                                <span className="flex-1">
                                  {THAI_WEEKDAY_ABBR[idx]} {getDayNumber(entry.date)}
                                  {isToday && " · วันนี้"}
                                </span>
                                <span>{closed ? "หยุด" : entry.name}</span>
                              </p>
                              <p className={`ml-6 mt-px text-[15px] ${MUTED}`}>
                                {closed ? "ไม่มีเวร" : cookNames(entry) || "ยังไม่ได้ระบุรายชื่อ"}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className={`border-b ${RULE} py-6`}>
                        <p className="font-semibold">สัปดาห์นี้สิ้นสุดแล้ว</p>
                        <p className={`text-sm ${MUTED}`}>แสดงตารางสัปดาห์ถัดไปด้านล่าง</p>
                      </div>
                    )}

                    {cookNextEntries.length > 0 && (
                      <>
                        <h3 className="mt-7 text-base font-bold">
                          สัปดาห์ถัดไป <span className={`font-normal ${MUTED}`}>{formatShortRange(cookNextStart, cookNextEnd)}</span>
                        </h3>
                        <div className={`mt-1.5 border-b ${RULE}`}>
                          {cookNextEntries.map((entry) => {
                            const idx = dayIndex(entry.date);
                            const rowInner = (
                              <>
                                <span
                                  className="h-[11px] w-[11px] shrink-0 rounded-full ring-1 ring-black/20"
                                  style={{ backgroundColor: THAI_DAY_DOTS[idx] }}
                                  aria-hidden="true"
                                />
                                <span className="flex-1">
                                  {THAI_WEEKDAY_ABBR[idx]} {getDayNumber(entry.date)}
                                </span>
                                <span>{entry.name || "หยุด"}</span>
                              </>
                            );
                            // Holidays have no group, so there is nothing to open.
                            return entry.name ? (
                              <button
                                key={entry.date}
                                type="button"
                                onClick={() => setForecastModal({ type: "cook", entry })}
                                className={`group flex w-full items-center gap-3 border-t ${RULE} min-h-11 py-2.5 text-left hover:bg-[#F3F5F4] dark:hover:bg-slate-900`}
                              >
                                {rowInner}
                                <ChevronRight className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                              </button>
                            ) : (
                              <p key={entry.date} className={`flex items-center gap-3 border-t ${RULE} py-2.5`}>
                                {rowInner}
                                <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                              </p>
                            );
                          })}
                        </div>
                        <p className={`mt-2.5 text-sm ${MUTED}`}>กดที่วันเพื่อดูรายชื่อแม่ครัว</p>
                      </>
                    )}
                  </>
                ) : (
                  <div className={`border-b ${RULE} py-6`}>
                    <p className="font-semibold">ไม่มีข้อมูลตารางเวรแม่ครัว</p>
                    <p className={`text-sm ${MUTED}`}>ระบบจะแสดงข้อมูลเมื่อมีการจัดเวร</p>
                  </div>
                )}
              </section>
            </div>
          )
        )}

        {/* ---------- INFO ---------- */}
        {activeTab === "info" && (
          <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
            <section aria-label="ข้อมูลโรงเรียน" className="min-w-0 flex-[999_1_35rem]">
              <PanelTitle title="ข้อมูลโรงเรียน" />
              <dl>
                <div className={`flex flex-wrap gap-x-6 gap-y-1 border-b ${RULE} py-4`}>
                  <dt className={`basis-36 ${MUTED}`}>ชื่อโรงเรียน</dt>
                  <dd className="min-w-0 flex-[1_1_16rem] font-semibold">
                    {schoolInfo.name}
                    {schoolInfo.name_en && <span className={`block font-normal ${MUTED}`}>{schoolInfo.name_en}</span>}
                  </dd>
                </div>
                <div className={`flex flex-wrap gap-x-6 gap-y-1 border-b ${RULE} py-4`}>
                  <dt className={`basis-36 ${MUTED}`}>ที่อยู่</dt>
                  <dd className="min-w-0 flex-[1_1_16rem] font-medium">
                    {schoolInfo.address || <span className={`font-normal ${MUTED}`}>ไม่ได้ระบุ</span>}
                    {schoolInfo.address && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(schoolInfo.address)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 block py-2 -my-2 text-[15px] font-semibold underline underline-offset-[3px]"
                      >
                        เปิดใน Google Maps
                      </a>
                    )}
                  </dd>
                </div>
                <div className={`flex flex-wrap gap-x-6 gap-y-1 border-b ${RULE} py-4`}>
                  <dt className={`basis-36 ${MUTED}`}>โทรศัพท์</dt>
                  <dd className="min-w-0 flex-[1_1_16rem] font-medium">
                    {schoolInfo.phone || <span className={`font-normal ${MUTED}`}>ไม่ได้ระบุ</span>}
                    {schoolInfo.phone && (
                      <a href={`tel:${schoolInfo.phone}`} className="mt-0.5 block py-2 -my-2 text-[15px] font-semibold underline underline-offset-[3px]">
                        โทรเลย
                      </a>
                    )}
                  </dd>
                </div>
                <div className={`flex flex-wrap gap-x-6 gap-y-1 border-b ${RULE} py-4`}>
                  <dt className={`basis-36 ${MUTED}`}>อีเมล</dt>
                  <dd className="min-w-0 flex-[1_1_16rem] break-all font-medium">
                    {schoolInfo.email || <span className={`font-normal ${MUTED}`}>ไม่ได้ระบุ</span>}
                    {schoolInfo.email && (
                      <a href={`mailto:${schoolInfo.email}`} className="mt-0.5 block py-2 -my-2 text-[15px] font-semibold underline underline-offset-[3px]">
                        ส่งอีเมล
                      </a>
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <aside className="min-w-0 flex-[1_1_18rem]">
              <div className="rounded-[10px] bg-[#14201B] p-6 text-white dark:bg-slate-800">
                <h2 className="font-serif-thai text-[22px] font-bold">เข้าสู่ระบบ</h2>
                <p className="mb-[18px] mt-1.5 text-[15px] text-[#D5DEDA]">
                  สำหรับผู้บริหาร ครู นักเรียน และบุคลากรของโรงเรียน
                </p>
                <Link href={loginHref} className="block rounded-lg bg-white py-3 text-center font-bold text-[#14201B]">
                  เข้าสู่ระบบ
                </Link>
                <button type="button" onClick={changeSchool} className="mt-3 block min-h-11 w-full text-center text-[15px] font-medium text-white hover:underline">
                  เลือกโรงเรียนอื่น
                </button>
              </div>
              <p className={`mt-4 text-[15px] ${MUTED}`}>
                ลืมรหัสผ่านหรือเข้าสู่ระบบไม่ได้ ติดต่อฝ่ายธุรการ
                {schoolInfo.phone ? ` โทร ${schoolInfo.phone}` : ""}
              </p>
            </aside>
          </div>
        )}
        </div>
      </main>

      <footer className={`border-t ${RULE}`}>
        <div className={`mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-x-4 gap-y-2 px-4 sm:px-8 py-4 text-sm ${MUTED}`}>
          <span>{schoolInfo.name} · ระบบโดย TDK IT</span>
          <span className="flex flex-wrap gap-x-5">
            <Link href="/about" className="inline-flex min-h-11 items-center -my-3 font-semibold hover:underline">ติดต่อผู้พัฒนา</Link>
            <Link href="/privacy-policy" className="inline-flex min-h-11 items-center -my-3 hover:underline">นโยบายความเป็นส่วนตัว</Link>
          </span>
        </div>
      </footer>

      {/* Persistent Widgets & Dialogs */}
      <GuestChatWidget />
      <NewsDetailModal item={newsDetailModal} onClose={() => setNewsDetailModal(null)} />
      <ForecastDetailModal state={forecastModal} onClose={() => setForecastModal(null)} />
    </div>
  );
}

export default function SchoolHomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white dark:bg-slate-950">
          <RefreshCw className="h-6 w-6 animate-spin text-[#4A5751] dark:text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#4A5751] dark:text-slate-400">กำลังเตรียมพื้นที่โรงเรียน…</p>
        </div>
      }
    >
      <SchoolHomeContent />
    </Suspense>
  );
}
