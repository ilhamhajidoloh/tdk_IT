"use client";

import { Lock, ArrowRight } from "lucide-react";
import { type DBGrade, type DBSubject, type Tab } from "../types";
import { assessScore } from "../../../lib/studentScore";

interface OverviewTabProps {
  settingsList: any[];
  activeSettingId: number | null;
  onChangeSetting: (setting: any) => void;
  gpaValue: string;
  gpaCredits: number;
  gpaPending: number;
  gpaColor: string;
  gpaRingColor: string;
  filteredGrades: DBGrade[];
  subjectsList: DBSubject[];
  midtermMax: number;
  finalMax: number;
  setActiveTab: (tab: Tab) => void;
}

export default function OverviewTab({
  settingsList,
  activeSettingId,
  onChangeSetting,
  gpaValue,
  gpaCredits,
  gpaPending,
  gpaColor,
  gpaRingColor,
  filteredGrades,
  subjectsList,
  midtermMax,
  finalMax,
  setActiveTab,
}: OverviewTabProps) {
  const activeSetting = settingsList.find((s: any) => s.id === activeSettingId);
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

  const results = filteredGrades.map((g) => {
    const sub = subjectsList.find(
      (s) => s.name?.trim().toLowerCase() === g.subject?.trim().toLowerCase() && s.setting_id === activeSettingId
    );
    return assessScore(g, sub, { midterm: midtermMax, final: finalMax });
  });
  const graded = results.filter((r) => r.status === "graded");

  const scoredCount = results.filter((r) => r.mid !== null || r.fin !== null).length;
  const gradeACount = graded.filter((r) => r.percent >= 80).length;
  const passedCount = graded.filter((r) => r.percent >= 50).length;
  const needsImprovementCount = graded.filter((r) => r.percent < 50).length;
  const stats = [
    { label: "วิชาที่มีคะแนน", hint: "เทอมนี้", value: scoredCount },
    { label: "วิชาที่ได้เกรด A", hint: "≥ 80%", value: gradeACount },
    { label: "ผ่านเกณฑ์", hint: "≥ 50%", value: passedCount },
    { label: "ต้องปรับปรุง", hint: "< 50%", value: needsImprovementCount },
  ];

  return (
    <section aria-labelledby="grade-summary-title">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
        <h2 id="grade-summary-title" className="font-bold text-foreground text-base">ผลการเรียน</h2>
        <select
          aria-label="เลือกภาคเรียน"
          className="ui-input !w-auto !py-2 !text-sm font-semibold text-foreground"
          value={activeSettingId || ""}
          onChange={(e) => {
            const s = settingsList.find((x: any) => String(x.id) === e.target.value);
            if (s) onChangeSetting(s);
          }}
        >
          {settingsList.map((s) => (
            <option key={s.id} value={s.id}>
              ปี {s.academic_year} เทอม {s.term}{s.is_active ? " · ปัจจุบัน" : ""}
            </option>
          ))}
        </select>
      </div>

      {isGradeReleased ? (
        <div className="ui-card overflow-hidden md:flex">
          <div className="flex items-center gap-4 px-4 sm:px-5 py-4 md:w-72 md:shrink-0 border-b md:border-b-0 md:border-r border-border">
            <div className={`w-20 h-20 shrink-0 rounded-full border-4 ${gpaRingColor} flex items-center justify-center`}>
              <span className={`text-2xl font-extrabold tabular-nums ${gpaColor}`}>{gpaValue}</span>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-foreground">เกรดเฉลี่ย (GPA)</div>
              <div className="text-xs text-muted-foreground mt-0.5">{gpaCredits} หน่วยกิต</div>
              {gpaPending > 0 && (
                <div className="text-xs font-semibold text-muted-foreground mt-1">
                  ยังไม่รวม {gpaPending} วิชาที่รอคะแนน
                </div>
              )}
            </div>
          </div>

          <dl className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-px bg-border">
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col justify-center bg-card px-4 sm:px-5 py-3">
                <dt className="text-xs font-medium text-muted-foreground">
                  {stat.label} <span className="whitespace-nowrap">({stat.hint})</span>
                </dt>
                <dd className="text-2xl font-extrabold text-foreground tabular-nums mt-1">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="ui-card flex items-start gap-3 px-4 sm:px-5 py-4">
          <Lock className="w-5 h-5 shrink-0 mt-0.5 text-status-warn" />
          <p className="text-sm font-semibold text-foreground">
            ผลการเรียนเทอมนี้ยังไม่เปิดเผย
            <span className="block text-xs font-normal text-muted-foreground mt-0.5">ดูกำหนดประกาศผลได้ที่แท็บผลการเรียน</span>
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setActiveTab("grades")}
        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
      >
        ดูคะแนนรายวิชา
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </section>
  );
}
