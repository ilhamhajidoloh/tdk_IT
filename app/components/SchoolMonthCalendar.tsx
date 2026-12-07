"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type CalendarEvent = {
  id: string;
  title: string;
  event_date: string;
  event_type: string;
};

type Holiday = { id: string; date: string; reason: string };

type DayItem = { id: string; title: string; kind: "holiday" | "exam" | "other" };

const THAI_MONTHS_LONG = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const THAI_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

// Pairs keep at least 4.5:1 contrast in light and dark mode.
const KIND_STYLE: Record<DayItem["kind"], string> = {
  holiday: "bg-[#F6E3DD] text-[#8A2B1F] dark:bg-[#4A2019] dark:text-[#F3C9BE]",
  exam: "bg-[#E9ECEB] text-[#14201B] dark:bg-slate-700 dark:text-slate-100",
  other: "bg-[#E4ECE8] text-[#1F5C46] dark:bg-[#1B3A2E] dark:text-[#BFE3D2]",
};

function kindOf(type: string): DayItem["kind"] {
  if (type === "holiday") return "holiday";
  if (type === "exam" || type === "deadline") return "exam";
  return "other";
}

/**
 * Month calendar for the public school page. Holidays come from the page's own
 * (already schedule-filtered) holiday list; other events are fetched here.
 */
export default function SchoolMonthCalendar({
  schoolId,
  holidays,
  today,
}: {
  schoolId?: string | null;
  holidays: Holiday[];
  today: string;
}) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { y, m };
  });

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ userRole: "guest" });
    if (schoolId) params.append("schoolId", schoolId);
    fetch(`/api/calendar-events?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setEvents(data);
      })
      .catch((err) => console.error("Failed to fetch calendar events:", err))
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  // Events of type "holiday" are skipped: the holiday list already merges them
  // and removes days outside the school's schedule.
  const byDate = new Map<string, DayItem[]>();
  const add = (date: string, item: DayItem) => {
    const key = date.slice(0, 10);
    const list = byDate.get(key) ?? [];
    if (!list.some((x) => x.title === item.title)) list.push(item);
    byDate.set(key, list);
  };
  holidays.forEach((h) => add(h.date, { id: `h-${h.id}`, title: h.reason, kind: "holiday" }));
  events
    .filter((e) => e.event_type !== "holiday")
    .forEach((e) => add(e.event_date, { id: e.id, title: e.title, kind: kindOf(e.event_type) }));

  if (loaded && byDate.size === 0) return null;

  const { y, m } = view;
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const keyOf = (d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const monthList = Array.from({ length: daysInMonth }, (_, i) => i + 1)
    .flatMap((d) => (byDate.get(keyOf(d)) ?? []).map((item) => ({ d, item })));

  const shift = (delta: number) => {
    const next = new Date(Date.UTC(y, m - 1 + delta, 1));
    setView({ y: next.getUTCFullYear(), m: next.getUTCMonth() + 1 });
  };

  const navBtn =
    "grid h-9 w-9 place-items-center rounded-lg text-[#4A5751] hover:bg-[#E4E9E6] dark:text-slate-400 dark:hover:bg-slate-800";

  return (
    <section aria-label="ปฏิทิน" className="overflow-hidden rounded-[10px] border border-[#DCE3DF] dark:border-slate-800">
      <div className="flex items-center justify-between gap-3 border-b border-[#DCE3DF] bg-[#F3F5F4] px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button type="button" onClick={() => shift(-1)} className={navBtn} aria-label="เดือนก่อนหน้า">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 className="text-[17px] font-bold">
          {THAI_MONTHS_LONG[m - 1]} {y + 543}
        </h2>
        <button type="button" onClick={() => shift(1)} className={navBtn} aria-label="เดือนถัดไป">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Month grid (tablet and up) */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-b border-[#DCE3DF] text-center text-sm font-semibold text-[#4A5751] dark:border-slate-800 dark:text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1.5">{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: cellCount }, (_, i) => {
            const d = i - firstWeekday + 1;
            const valid = d >= 1 && d <= daysInMonth;
            const key = valid ? keyOf(d) : "";
            const items = valid ? byDate.get(key) ?? [] : [];
            const isToday = key === today;
            return (
              <div
                key={i}
                className={`min-h-16 border-b border-r border-[#E8EDEA] p-1.5 dark:border-slate-800 ${
                  valid ? "bg-white dark:bg-slate-950" : "bg-[#F8FAF9] dark:bg-slate-900/60"
                } ${isToday ? "outline outline-2 -outline-offset-2 outline-[#14201B] dark:outline-slate-200" : ""}`}
              >
                {valid && (
                  <>
                    <span className={`text-sm ${isToday ? "font-bold" : ""}`}>{d}</span>
                    {items.slice(0, 2).map((item) => (
                      <span
                        key={item.id}
                        title={item.title}
                        className={`mt-0.5 block truncate rounded px-1 py-px text-xs font-semibold leading-snug ${KIND_STYLE[item.kind]}`}
                      >
                        {item.title}
                      </span>
                    ))}
                    {items.length > 2 && (
                      <span className="mt-0.5 block text-xs text-[#4A5751] dark:text-slate-400">
                        +{items.length - 2} รายการ
                      </span>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* List (phones) */}
      <ul className="md:hidden">
        {monthList.length === 0 ? (
          <li className="px-4 py-5 text-[#4A5751] dark:text-slate-400">ไม่มีกิจกรรมในเดือนนี้</li>
        ) : (
          monthList.map(({ d, item }) => (
            <li key={item.id} className="flex items-start gap-3 border-t border-[#E8EDEA] px-4 py-3 first:border-t-0 dark:border-slate-800">
              <span className="w-14 shrink-0 text-sm font-semibold text-[#4A5751] dark:text-slate-400">
                {d} {THAI_MONTHS_SHORT[m - 1]}
              </span>
              <span className={`rounded px-1.5 py-0.5 text-sm font-semibold ${KIND_STYLE[item.kind]}`}>{item.title}</span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
