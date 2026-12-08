"use client";

import { Suspense, useEffect, useState, useMemo, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Plus, ShieldCheck, X } from "lucide-react";
import ThemeToggle from "./components/ThemeToggle";
import { SchoolLogo } from "./components/SchoolBrand";
import SuperAdminLoginModal, { type SuperAdminLinkState } from "./components/SuperAdminLoginModal";
import { useAuth } from "./lib/useAuth";

// ==========================================
// TYPE DEFINITION (Preserved from API)
// ==========================================

interface School {
  id: string;
  name: string;
  name_en?: string;
  subdomain: string;
  logo_url?: string;
  logo_drive_file_id?: string;
  address?: string;
  phone?: string;
  email?: string;
}

const SCHOOLS_CACHE_KEY = "schools-list";
const SCHOOLS_CACHE_TTL_MS = 10 * 60 * 1000;

// Memoised by the raw string so useSyncExternalStore gets a stable reference.
let cachedRaw: string | null = null;
let cachedValue: School[] | null = null;

function readCachedSchools(): School[] | null {
  try {
    const raw = sessionStorage.getItem(SCHOOLS_CACHE_KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = null;
    if (raw) {
      const { at, value } = JSON.parse(raw);
      if (Array.isArray(value) && Date.now() - at < SCHOOLS_CACHE_TTL_MS) cachedValue = value;
    }
  } catch {
    cachedValue = null;
  }
  return cachedValue;
}

const subscribeNoop = () => () => {};
const NO_SCHOOLS: School[] = [];

function LandingPageContent() {
  // Cached list from sessionStorage is read via useSyncExternalStore so the
  // first client render can use it without a setState inside the effect,
  // and the server snapshot (null) keeps hydration consistent.
  const cachedSchools = useSyncExternalStore(subscribeNoop, readCachedSchools, () => null);
  const [fetchedSchools, setFetchedSchools] = useState<School[] | null>(null);
  const [fetching, setFetching] = useState(true);
  const schools = fetchedSchools ?? cachedSchools ?? NO_SCHOOLS;
  const loading = fetchedSchools === null && cachedSchools === null && fetching;
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const directSchoolParam = searchParams.get("school");
  const isSuperAdminFlow =
    searchParams.get("superAdminLogin") === "1" ||
    Boolean(searchParams.get("linkEmail")) ||
    Boolean(searchParams.get("error")) ||
    searchParams.get("google") === "1" ||
    searchParams.get("line") === "1" ||
    searchParams.get("facebook") === "1";

  const [superAdminModalOpen, setSuperAdminModalOpen] = useState(
    () =>
      searchParams.get("superAdminLogin") === "1" ||
      Boolean(searchParams.get("linkEmail")) ||
      Boolean(searchParams.get("error"))
  );
  const [superAdminError, setSuperAdminError] = useState(
    () => searchParams.get("error") || ""
  );
  const [superAdminLinkState, setSuperAdminLinkState] = useState<SuperAdminLinkState | null>(() => {
    const email = searchParams.get("linkEmail");
    const provider = searchParams.get("provider");
    const sig = searchParams.get("sig");
    return email && provider && sig ? { email, provider, sig } : null;
  });

  // Handle Super Admin OAuth callback & clean URL parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasOAuthSuccess =
      params.get("google") === "1" ||
      params.get("line") === "1" ||
      params.get("facebook") === "1";
    const hasSuperAdminParams =
      params.get("superAdminLogin") === "1" ||
      Boolean(params.get("error")) ||
      Boolean(params.get("linkEmail")) ||
      hasOAuthSuccess;

    if (!hasSuperAdminParams) return;

    window.history.replaceState({}, "", "/");

    if (hasOAuthSuccess) {
      fetch("/api/me")
        .then((res) => (res.ok ? res.json() : null))
        .then((me) => {
          if (me?.role === "super_admin") {
            router.push("/super-admin");
          }
        })
        .catch(() => {});
    }
  }, [router]);

  const handleOpenSuperAdmin = () => {
    if (user?.role === "super_admin") {
      router.push("/super-admin");
      return;
    }
    setSuperAdminError("");
    setSuperAdminModalOpen(true);
  };

  // ==========================================
  // EXACT API LOGIC & ROUTING PRESERVED
  // ==========================================
  useEffect(() => {
    if (directSchoolParam) {
      router.replace(`/home?school=${encodeURIComponent(directSchoolParam)}`);
      return;
    }
    if (!isSuperAdminFlow) {
      const savedSchool = localStorage.getItem("selectedSchool")?.trim();
      if (savedSchool) {
        router.replace(`/home?school=${encodeURIComponent(savedSchool)}`);
        return;
      }
    }
    let cancelled = false;
    fetch("/api/public/schools")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        setFetchedSchools(data);
        try { sessionStorage.setItem(SCHOOLS_CACHE_KEY, JSON.stringify({ at: Date.now(), value: data })); } catch {}
      })
      .catch((err) => console.error("Error fetching schools:", err))
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [directSchoolParam, isSuperAdminFlow, router]);

  const selectSchool = (subdomain: string) => {
    localStorage.setItem("selectedSchool", subdomain);
    router.push(`/home?school=${encodeURIComponent(subdomain)}`);
  };

  // Instant client-side search filter for schools
  const filteredSchools = useMemo(() => {
    if (!searchQuery.trim()) return schools;
    const q = searchQuery.toLowerCase();
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.name_en && s.name_en.toLowerCase().includes(q)) ||
        s.subdomain.toLowerCase().includes(q) ||
        (s.address && s.address.toLowerCase().includes(q))
    );
  }, [schools, searchQuery]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#14201B] dark:bg-slate-950 dark:text-slate-100 transition-colors">

      {/* Header */}
      <header className="mx-auto w-full max-w-6xl px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14201B] dark:focus-visible:ring-slate-200"
          aria-label="TDK IT หน้าแรก"
        >
          TDK IT
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleOpenSuperAdmin}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3DF] dark:border-slate-700 px-3.5 py-2 text-sm font-semibold text-[#4A5751] dark:text-slate-300 hover:border-[#14201B] hover:text-[#14201B] dark:hover:border-slate-300 dark:hover:text-white transition-colors"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{user?.role === "super_admin" ? "Control Plane" : "ผู้ดูแลระบบ"}</span>
          </button>
          <Link
            href="/school-request"
            className="inline-flex items-center rounded-full border-[1.5px] border-[#14201B] dark:border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-[#14201B] hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-950 transition-colors"
          >
            ขอเพิ่มโรงเรียน
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-8 pb-16 sm:pb-20">

        {/* Intro + search */}
        <section className="flex flex-wrap items-end justify-between gap-6 pt-8 sm:pt-10 pb-8">
          <div className="min-w-0 flex-[999_1_32rem]">
            <p className="text-sm font-semibold text-[#4A5751] dark:text-slate-400">
              {loading ? "กำลังโหลดรายชื่อโรงเรียน…" : `${schools.length} โรงเรียนในเครือข่าย`}
            </p>
            <h1 className="mt-2 font-serif-thai text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.25]">
              จุดเริ่มต้นของทุก <br className="hidden sm:inline" />
              โรงเรียนที่ดี
            </h1>
            <p className="mt-3 text-base sm:text-lg text-[#4A5751] dark:text-slate-400">
              แตะตราโรงเรียนของคุณเพื่อดูข่าวสาร ตารางเวร และปฏิทิน
            </p>
          </div>

          {!loading && schools.length > 0 && (
            <div className="min-w-0 flex-[1_1_18rem]">
              <label htmlFor="school-search" className="mb-1.5 block text-sm font-semibold">
                ค้นหาโรงเรียน
              </label>
              <div className="relative">
                <input
                  id="school-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อโรงเรียน"
                  className="h-12 w-full rounded-full border-[1.5px] border-[#14201B] dark:border-slate-600 bg-white dark:bg-slate-900 pl-5 pr-11 text-base placeholder:text-[#6B7A73] dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#14201B]/25 dark:focus:ring-slate-300/30"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-full text-[#4A5751] hover:bg-[#F2F5F3] dark:text-slate-400 dark:hover:bg-slate-800"
                    aria-label="ล้างคำค้นหา"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Logo wall */}
        {loading ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-4" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <li
                key={i}
                className="flex flex-col items-center gap-4 rounded-2xl border border-[#DCE3DF] dark:border-slate-800 px-4 pt-7 pb-6 animate-pulse"
              >
                <div className="h-[6.5rem] w-[6.5rem] rounded-full bg-[#F2F5F3] dark:bg-slate-800" />
                <div className="h-4 w-3/4 rounded bg-[#F2F5F3] dark:bg-slate-800" />
                <div className="h-3 w-1/2 rounded bg-[#F2F5F3] dark:bg-slate-800" />
              </li>
            ))}
          </ul>
        ) : schools.length === 0 ? (
          <div className="rounded-2xl border-[1.5px] border-dashed border-[#8FA39A] dark:border-slate-700 p-10 sm:p-12 text-center">
            <h2 className="font-serif-thai text-2xl font-bold">ยังไม่มีโรงเรียนในระบบ</h2>
            <p className="mt-2 text-[#4A5751] dark:text-slate-400">
              ส่งคำขอเพื่อเพิ่มโรงเรียนของคุณเป็นโรงเรียนแรกในเครือข่าย
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/school-request"
                className="inline-flex items-center rounded-full bg-[#14201B] dark:bg-slate-100 px-6 py-3 text-sm font-bold text-white dark:text-slate-950 hover:opacity-90 transition-opacity"
              >
                ส่งคำขอเพิ่มโรงเรียน
              </Link>
              <button
                type="button"
                onClick={handleOpenSuperAdmin}
                className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#14201B] dark:border-slate-300 px-6 py-3 text-sm font-bold text-[#14201B] dark:text-slate-100 hover:bg-[#14201B] hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-950 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{user?.role === "super_admin" ? "ไปที่ Control Plane" : "เข้าสู่ระบบ Super Admin"}</span>
              </button>
            </div>
          </div>
        ) : filteredSchools.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE3DF] dark:border-slate-800 p-8 sm:p-10">
            <h2 className="text-lg font-semibold">ไม่พบโรงเรียนที่ตรงกับ &quot;{searchQuery}&quot;</h2>
            <p className="mt-1 text-[#4A5751] dark:text-slate-400">
              ลองตรวจสอบตัวสะกด หรือ{" "}
              <Link href="/school-request" className="font-semibold underline underline-offset-4">
                ส่งคำขอเพิ่มโรงเรียน
              </Link>
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-5 rounded-full border border-[#DCE3DF] dark:border-slate-700 px-5 py-2.5 text-sm font-semibold hover:bg-[#F2F5F3] dark:hover:bg-slate-800 transition-colors"
            >
              ล้างคำค้นหา
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-4">
            {filteredSchools.map((school) => (
              <li key={school.id}>
                <button
                  type="button"
                  onClick={() => selectSchool(school.subdomain)}
                  className="group flex h-full w-full flex-col items-center gap-4 rounded-2xl border border-[#DCE3DF] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-7 pb-6 text-center transition-colors hover:border-[#14201B] dark:hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14201B] dark:focus-visible:ring-slate-200"
                >
                  <span className="grid h-[6.5rem] w-[6.5rem] place-items-center rounded-full bg-white dark:bg-slate-800 ring-1 ring-[#DCE3DF] dark:ring-slate-700 transition group-hover:ring-2 group-hover:ring-[#14201B] dark:group-hover:ring-slate-300">
                    <SchoolLogo
                      school={school}
                      schoolKey={school.id}
                      alt=""
                      className="h-[5.5rem] w-[5.5rem] rounded-full"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base sm:text-[17px] font-semibold leading-snug line-clamp-2">
                      {school.name}
                    </span>
                    {(school.address || school.name_en) && (
                      <span className="mt-1 block text-[13px] text-[#4A5751] dark:text-slate-400 line-clamp-1">
                        {school.address || school.name_en}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}

            {/* Join tile */}
            {!searchQuery && (
              <li>
                <Link
                  href="/school-request"
                  className="flex h-full flex-col items-center justify-center gap-4 rounded-2xl border-[1.5px] border-dashed border-[#8FA39A] dark:border-slate-700 px-4 pt-7 pb-6 text-center transition-colors hover:border-[#14201B] dark:hover:border-slate-400"
                >
                  <span className="grid h-[6.5rem] w-[6.5rem] place-items-center rounded-full border-[1.5px] border-dashed border-[#8FA39A] dark:border-slate-600">
                    <Plus className="h-8 w-8" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-base sm:text-[17px] font-semibold">โรงเรียนของคุณ</span>
                    <span className="mt-1 block text-[13px] text-[#4A5751] dark:text-slate-400">ส่งคำขอเข้าร่วม</span>
                  </span>
                </Link>
              </li>
            )}
          </ul>
        )}

        {/* What each school gets */}
        <section className="mt-16 sm:mt-20 flex flex-wrap gap-x-12 gap-y-6 border-t border-[#DCE3DF] dark:border-slate-800 pt-8">
          <h2 className="flex-[1_1_16rem] font-serif-thai text-2xl sm:text-[28px] font-bold leading-snug">
            สิ่งที่แต่ละโรงเรียนได้
          </h2>
          <dl className="min-w-0 flex-[999_1_36rem] grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-8 gap-y-6">
            <div>
              <dt className="text-[17px] font-bold">หน้าข่าวสาร</dt>
              <dd className="mt-1 text-[#4A5751] dark:text-slate-400">ประกาศถึงผู้ปกครองและนักเรียนในที่เดียว</dd>
            </div>
            <div>
              <dt className="text-[17px] font-bold">ตารางเวร</dt>
              <dd className="mt-1 text-[#4A5751] dark:text-slate-400">เวรครูรายสัปดาห์และเวรแม่ครัวรายวัน</dd>
            </div>
            <div>
              <dt className="text-[17px] font-bold">ปฏิทินโรงเรียน</dt>
              <dd className="mt-1 text-[#4A5751] dark:text-slate-400">กิจกรรมประจำภาคเรียนและวันหยุด</dd>
            </div>
          </dl>
        </section>

      </main>

      <SuperAdminLoginModal
        open={superAdminModalOpen}
        onClose={() => {
          setSuperAdminModalOpen(false);
          setSuperAdminError("");
        }}
        initialError={superAdminError}
        onClearError={() => setSuperAdminError("")}
        initialLinkState={superAdminLinkState}
        onClearLinkState={() => setSuperAdminLinkState(null)}
      />
    </div>
  );
}

export default function LandingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
          <p className="text-sm font-semibold text-[#4A5751] dark:text-slate-400">กำลังเตรียมพื้นที่โรงเรียน…</p>
        </div>
      }
    >
      <LandingPageContent />
    </Suspense>
  );
}
