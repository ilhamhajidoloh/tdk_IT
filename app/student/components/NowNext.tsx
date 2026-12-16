"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { type SchedulePeriod, type ScheduleEntry } from "./types";

interface NowNextProps {
  entries: ScheduleEntry[];
  periods: SchedulePeriod[];
  onOpenSchedule: () => void;
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export default function NowNext({ entries, periods, onOpenSchedule }: NowNextProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const minutes = now.getHours() * 60 + now.getMinutes();
  const lessons = entries
    .filter((e) => !periods.find((p) => p.id === e.period_id)?.is_break)
    .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
  const current = lessons.find((e) => minutes >= toMinutes(e.start_time) && minutes < toMinutes(e.end_time));
  const next = lessons.find((e) => toMinutes(e.start_time) > minutes);

  const rows = [
    current && { label: "ตอนนี้", entry: current, note: `เหลือ ${toMinutes(current.end_time) - minutes} นาที` },
    next && { label: "ถัดไป", entry: next, note: null },
  ].filter((row) => !!row);

  return (
    <section aria-labelledby="now-next-title">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 id="now-next-title" className="font-bold text-foreground text-base">คาบเรียนวันนี้</h2>
        <button
          type="button"
          onClick={onOpenSchedule}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80 shrink-0"
        >
          ดูตารางทั้งหมด
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="ui-card overflow-hidden divide-y divide-border">
        {rows.length === 0 ? (
          <p className="px-4 sm:px-5 py-4 text-sm font-medium text-muted-foreground">
            {lessons.length === 0 ? "วันนี้ไม่มีคาบเรียน" : "เรียนครบทุกคาบของวันนี้แล้ว"}
          </p>
        ) : (
          rows.map(({ label, entry, note }) => {
            const isCurrent = label === "ตอนนี้";
            const teacher = entry.teacher_name || entry.teacher_names?.join(", ");
            return (
              <div key={label} className={`flex gap-4 px-4 sm:px-5 ${isCurrent ? "py-4 bg-primary/8" : "py-3"}`}>
                <div className="w-14 shrink-0 tabular-nums">
                  <div className={`text-xs font-bold ${isCurrent ? "text-primary" : "text-muted-foreground"}`}>{label}</div>
                  <div className="text-sm font-bold text-foreground mt-0.5">{entry.start_time.slice(0, 5)}</div>
                  <div className="text-xs text-muted-foreground">{entry.end_time.slice(0, 5)}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`font-bold text-foreground break-words ${isCurrent ? "text-lg leading-snug" : "text-sm"}`}>
                    {entry.subject_name}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    คาบ {entry.period_no}
                    {teacher ? ` · อ.${teacher}` : ""}
                  </p>
                  {note && <p className="text-xs font-semibold text-foreground mt-1 tabular-nums">{note}</p>}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
