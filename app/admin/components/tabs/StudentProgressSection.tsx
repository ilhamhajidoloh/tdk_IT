"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Search,
  User,
  BookOpen,
  Calendar,
  AlertCircle,
  Users,
  Layers,
  Eye,
  EyeOff,
} from "lucide-react";
import { getClassroomName } from "@/app/lib/classroom";

interface RosterStudent {
  id: string;
  student_id: string;
  name: string;
  gender?: string | null;
  classroom_id: string;
  student_number?: number | null;
  classroom_name: string;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
}

interface TermInfo {
  term_key: string;
  academic_year: string;
  term: string;
  classroom_name: string | null;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
}

interface ProgressRecord {
  term_key: string;
  academic_year: string;
  term: string;
  classroom_name: string | null;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
  subject_key: string;
  subject_name: string;
  midterm_score: number | null;
  final_score: number | null;
  total_score: number;
  midterm_max: number;
  final_max: number;
  total_max: number;
  midterm_pct: number | null;
  final_pct: number | null;
  total_pct: number;
  grade: string;
  grade_point: number;
  class_avg_total: number | null;
  class_avg_midterm: number | null;
  class_avg_final: number | null;
  class_avg_total_pct: number | null;
  class_avg_midterm_pct: number | null;
  class_avg_final_pct: number | null;
}

interface StudentProgressData {
  student: {
    id: string;
    student_id: string;
    name: string;
    gender?: string | null;
  };
  academic_years: string[];
  terms: TermInfo[];
  subjects: Array<{ subject_key: string; subject_name: string }>;
  records: ProgressRecord[];
}

interface ClassroomOption {
  classroom_id: string;
  classroom_name: string;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
}

interface StudentProgressSectionProps {
  selectedSettingId: number | null;
  currentAcademicYear: string;
  token: string | null;
}

type ComparisonMode = "within_year" | "across_years_yearly" | "across_years_terms";
type ScoreMode = "total" | "split";
type SplitAllSubjectPart = "midterm" | "final";
type MetricUnit = "raw" | "pct";

interface PeriodPoint {
  key: string;
  label: string;
  classroomLabel: string;
  bySubject: Map<
    string,
    {
      total: number;
      midterm: number | null;
      final: number | null;
      total_pct: number;
      midterm_pct: number | null;
      final_pct: number | null;
      total_max: number;
      midterm_max: number;
      final_max: number;
      class_avg_total: number | null;
      class_avg_midterm: number | null;
      class_avg_final: number | null;
      class_avg_total_pct: number | null;
      class_avg_midterm_pct: number | null;
      class_avg_final_pct: number | null;
    }
  >;
}

const SUBJECT_LINE_COLORS = [
  "#2563eb",
  "#0284c7",
  "#4f46e5",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#ea580c",
  "#db2777",
  "#0369a1",
  "#4338ca",
  "#b45309",
  "#6d28d9",
];

const TOOLTIP_STYLE = {
  backgroundColor: "var(--surface-card)",
  borderRadius: "0.75rem",
  border: "1px solid var(--border-hairline)",
  boxShadow: "var(--shadow-sm)",
  color: "var(--ink)",
  fontSize: "12px",
};

function avg(nums: Array<number | null | undefined>): number | null {
  const valid = nums.filter((n): n is number => typeof n === "number" && !Number.isNaN(n));
  if (valid.length === 0) return null;
  return Number((valid.reduce((sum, n) => sum + n, 0) / valid.length).toFixed(2));
}

export default function StudentProgressSection({
  selectedSettingId,
  currentAcademicYear,
  token,
}: StudentProgressSectionProps) {
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  const [classroomFilter, setClassroomFilter] = useState<string>("all");
  const [studentSearch, setStudentSearch] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  const [progress, setProgress] = useState<StudentProgressData | null>(null);
  const [progressLoading, setProgressLoading] = useState(false);

  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>("within_year");
  const [selectedYear, setSelectedYear] = useState<string>(currentAcademicYear);
  const [scoreMode, setScoreMode] = useState<ScoreMode>("total");
  const [splitAllPart, setSplitAllPart] = useState<SplitAllSubjectPart>("midterm");
  const [metricUnit, setMetricUnit] = useState<MetricUnit>("raw");
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>("all");
  const [showClassAvg, setShowClassAvg] = useState<boolean>(true);
  const [hiddenSubjects, setHiddenSubjects] = useState<Set<string>>(new Set());

  // 1. Fetch student roster for the active setting
  useEffect(() => {
    if (!selectedSettingId || !token) return;
    let active = true;
    const loadRoster = async () => {
      setRosterLoading(true);
      try {
        const res = await fetch(
          `/api/admin/analytics/student-progress?settingId=${selectedSettingId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error("Failed to load students");
        const json = await res.json();
        if (!active) return;
        const list: RosterStudent[] = json.students || [];
        setRoster(list);
        setSelectedStudentId((prev) => {
          if (prev && list.some((s) => s.student_id === prev)) return prev;
          return list[0]?.student_id || "";
        });
      } catch (err) {
        console.error("Error loading student roster:", err);
        if (active) setRoster([]);
      } finally {
        if (active) setRosterLoading(false);
      }
    };
    loadRoster();
    return () => {
      active = false;
    };
  }, [selectedSettingId, token]);

  // ตัวเลือกห้องได้จากรายชื่อเอง ไม่ต้องพึ่งสถิติของเทอมที่เลือก
  const classrooms = useMemo<ClassroomOption[]>(() => {
    const byId = new Map<string, ClassroomOption>();
    for (const st of roster) byId.set(st.classroom_id, st);
    return Array.from(byId.values()).sort((a, b) =>
      a.classroom_name.localeCompare(b.classroom_name, "th", { numeric: true })
    );
  }, [roster]);

  // Filtered roster by classroom + search
  const filteredRoster = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return roster.filter((st) => {
      const matchClass = classroomFilter === "all" || st.classroom_id === classroomFilter;
      const matchSearch =
        !q ||
        st.name.toLowerCase().includes(q) ||
        st.student_id.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [roster, classroomFilter, studentSearch]);

  // Derive effective student ID without synchronous setState in effect
  const effectiveStudentId = useMemo(() => {
    if (filteredRoster.some((st) => st.student_id === selectedStudentId)) {
      return selectedStudentId;
    }
    return filteredRoster[0]?.student_id || "";
  }, [filteredRoster, selectedStudentId]);

  // 2. Fetch selected student's progress history
  useEffect(() => {
    if (!selectedSettingId || !effectiveStudentId || !token) return;
    let active = true;
    const run = async () => {
      setProgressLoading(true);
      try {
        const res = await fetch(
          `/api/admin/analytics/student-progress?settingId=${selectedSettingId}&studentId=${encodeURIComponent(
            effectiveStudentId
          )}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error("Failed to load student progress");
        const json: StudentProgressData = await res.json();
        if (!active) return;
        setProgress(json);
        setHiddenSubjects(new Set());
        if (json.academic_years.length > 0) {
          setSelectedYear((prev) => {
            if (prev && json.academic_years.includes(prev)) return prev;
            if (json.academic_years.includes(currentAcademicYear)) return currentAcademicYear;
            return json.academic_years[json.academic_years.length - 1];
          });
        }
        setSelectedSubjectKey((prev) => {
          if (prev === "all") return "all";
          return json.subjects.some((s) => s.subject_key === prev) ? prev : "all";
        });
      } catch (err) {
        console.error("Error loading student progress:", err);
        if (active) setProgress(null);
      } finally {
        if (active) setProgressLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [selectedSettingId, effectiveStudentId, token, currentAcademicYear]);

  // 3. Build normalized period points according to ComparisonMode
  const periodPoints = useMemo<PeriodPoint[]>(() => {
    if (!progress || progress.records.length === 0) return [];

    if (comparisonMode === "within_year") {
      const targetTerms = progress.terms.filter((t) => t.academic_year === selectedYear);
      return targetTerms.map((t) => {
        const bySubject = new Map<string, PeriodPoint["bySubject"] extends Map<string, infer V> ? V : never>();
        progress.records
          .filter((r) => r.term_key === t.term_key)
          .forEach((r) => {
            bySubject.set(r.subject_key, {
              total: r.total_score,
              midterm: r.midterm_score,
              final: r.final_score,
              total_pct: r.total_pct,
              midterm_pct: r.midterm_pct,
              final_pct: r.final_pct,
              total_max: r.total_max,
              midterm_max: r.midterm_max,
              final_max: r.final_max,
              class_avg_total: r.class_avg_total,
              class_avg_midterm: r.class_avg_midterm,
              class_avg_final: r.class_avg_final,
              class_avg_total_pct: r.class_avg_total_pct,
              class_avg_midterm_pct: r.class_avg_midterm_pct,
              class_avg_final_pct: r.class_avg_final_pct,
            });
          });
        return {
          key: t.term_key,
          label: `เทอม ${t.term}/${t.academic_year}`,
          classroomLabel: t.classroom_name ? getClassroomName(t) : "",
          bySubject,
        };
      });
    }

    if (comparisonMode === "across_years_terms") {
      return progress.terms.map((t) => {
        const bySubject = new Map<string, PeriodPoint["bySubject"] extends Map<string, infer V> ? V : never>();
        progress.records
          .filter((r) => r.term_key === t.term_key)
          .forEach((r) => {
            bySubject.set(r.subject_key, {
              total: r.total_score,
              midterm: r.midterm_score,
              final: r.final_score,
              total_pct: r.total_pct,
              midterm_pct: r.midterm_pct,
              final_pct: r.final_pct,
              total_max: r.total_max,
              midterm_max: r.midterm_max,
              final_max: r.final_max,
              class_avg_total: r.class_avg_total,
              class_avg_midterm: r.class_avg_midterm,
              class_avg_final: r.class_avg_final,
              class_avg_total_pct: r.class_avg_total_pct,
              class_avg_midterm_pct: r.class_avg_midterm_pct,
              class_avg_final_pct: r.class_avg_final_pct,
            });
          });
        return {
          key: t.term_key,
          label: `${t.term}/${t.academic_year}`,
          classroomLabel: t.classroom_name ? getClassroomName(t) : "",
          bySubject,
        };
      });
    }

    // across_years_yearly: average per academic year per subject
    return progress.academic_years.map((year) => {
      const yearRecords = progress.records.filter((r) => r.academic_year === year);
      const yearTerm = progress.terms.find((t) => t.academic_year === year && t.classroom_name);
      const bySubject = new Map<string, PeriodPoint["bySubject"] extends Map<string, infer V> ? V : never>();

      const grouped = new Map<string, ProgressRecord[]>();
      yearRecords.forEach((r) => {
        if (!grouped.has(r.subject_key)) grouped.set(r.subject_key, []);
        grouped.get(r.subject_key)!.push(r);
      });

      grouped.forEach((recs, subjKey) => {
        const totalAvg = avg(recs.map((r) => r.total_score)) ?? 0;
        const totalPctAvg = avg(recs.map((r) => r.total_pct)) ?? 0;
        bySubject.set(subjKey, {
          total: totalAvg,
          midterm: avg(recs.map((r) => r.midterm_score)),
          final: avg(recs.map((r) => r.final_score)),
          total_pct: totalPctAvg,
          midterm_pct: avg(recs.map((r) => r.midterm_pct)),
          final_pct: avg(recs.map((r) => r.final_pct)),
          total_max: avg(recs.map((r) => r.total_max)) ?? 100,
          midterm_max: avg(recs.map((r) => r.midterm_max)) ?? 50,
          final_max: avg(recs.map((r) => r.final_max)) ?? 50,
          class_avg_total: avg(recs.map((r) => r.class_avg_total)),
          class_avg_midterm: avg(recs.map((r) => r.class_avg_midterm)),
          class_avg_final: avg(recs.map((r) => r.class_avg_final)),
          class_avg_total_pct: avg(recs.map((r) => r.class_avg_total_pct)),
          class_avg_midterm_pct: avg(recs.map((r) => r.class_avg_midterm_pct)),
          class_avg_final_pct: avg(recs.map((r) => r.class_avg_final_pct)),
        });
      });

      return {
        key: year,
        label: `ปี ${year}`,
        classroomLabel: yearTerm?.classroom_name ? getClassroomName(yearTerm) : "",
        bySubject,
      };
    });
  }, [progress, comparisonMode, selectedYear]);

  // Subjects that actually appear in the currently selected periodPoints
  const activeSubjects = useMemo(() => {
    if (!progress) return [];
    const present = new Set<string>();
    periodPoints.forEach((p) => {
      p.bySubject.forEach((_, key) => present.add(key));
    });
    return progress.subjects.filter((s) => present.has(s.subject_key));
  }, [progress, periodPoints]);

  const subjectColorMap = useMemo(() => {
    const map = new Map<string, string>();
    (progress?.subjects || []).forEach((s, idx) => {
      map.set(s.subject_key, SUBJECT_LINE_COLORS[idx % SUBJECT_LINE_COLORS.length]);
    });
    return map;
  }, [progress]);

  // 4. Build Recharts dataset
  const chartData = useMemo(() => {
    return periodPoints.map((pt) => {
      const row: Record<string, string | number | null> = {
        period: pt.label,
        classroom: pt.classroomLabel,
      };

      if (selectedSubjectKey !== "all") {
        const entry = pt.bySubject.get(selectedSubjectKey);
        if (scoreMode === "total") {
          row.student_total = entry
            ? metricUnit === "pct"
              ? entry.total_pct
              : entry.total
            : null;
          row.class_total = entry
            ? metricUnit === "pct"
              ? entry.class_avg_total_pct
              : entry.class_avg_total
            : null;
        } else {
          row.student_midterm = entry
            ? metricUnit === "pct"
              ? entry.midterm_pct
              : entry.midterm
            : null;
          row.student_final = entry
            ? metricUnit === "pct"
              ? entry.final_pct
              : entry.final
            : null;
          row.class_midterm = entry
            ? metricUnit === "pct"
              ? entry.class_avg_midterm_pct
              : entry.class_avg_midterm
            : null;
          row.class_final = entry
            ? metricUnit === "pct"
              ? entry.class_avg_final_pct
              : entry.class_avg_final
            : null;
        }
      } else {
        activeSubjects.forEach((subj) => {
          const entry = pt.bySubject.get(subj.subject_key);
          if (!entry) {
            row[subj.subject_key] = null;
            return;
          }
          if (scoreMode === "total") {
            row[subj.subject_key] = metricUnit === "pct" ? entry.total_pct : entry.total;
          } else if (splitAllPart === "midterm") {
            row[subj.subject_key] = metricUnit === "pct" ? entry.midterm_pct : entry.midterm;
          } else {
            row[subj.subject_key] = metricUnit === "pct" ? entry.final_pct : entry.final;
          }
        });
      }

      return row;
    });
  }, [periodPoints, selectedSubjectKey, scoreMode, splitAllPart, metricUnit, activeSubjects]);

  // 5. KPI Summary for current view
  const kpiSummary = useMemo(() => {
    if (periodPoints.length === 0) return null;

    const getVal = (pt: PeriodPoint, subjKey: string): number | null => {
      const e = pt.bySubject.get(subjKey);
      if (!e) return null;
      if (scoreMode === "total") return metricUnit === "pct" ? e.total_pct : e.total;
      if (selectedSubjectKey !== "all") return metricUnit === "pct" ? e.total_pct : e.total;
      if (splitAllPart === "midterm") return metricUnit === "pct" ? e.midterm_pct : e.midterm;
      return metricUnit === "pct" ? e.final_pct : e.final;
    };

    const getClassVal = (pt: PeriodPoint, subjKey: string): number | null => {
      const e = pt.bySubject.get(subjKey);
      if (!e) return null;
      if (scoreMode === "total") return metricUnit === "pct" ? e.class_avg_total_pct : e.class_avg_total;
      if (selectedSubjectKey !== "all") return metricUnit === "pct" ? e.class_avg_total_pct : e.class_avg_total;
      if (splitAllPart === "midterm") return metricUnit === "pct" ? e.class_avg_midterm_pct : e.class_avg_midterm;
      return metricUnit === "pct" ? e.class_avg_final_pct : e.class_avg_final;
    };

    const series: Array<{ val: number; classVal: number | null; label: string }> = [];
    periodPoints.forEach((pt) => {
      if (selectedSubjectKey !== "all") {
        const v = getVal(pt, selectedSubjectKey);
        if (v !== null) {
          series.push({ val: v, classVal: getClassVal(pt, selectedSubjectKey), label: pt.label });
        }
      } else {
        const vals = activeSubjects
          .filter((s) => !hiddenSubjects.has(s.subject_key))
          .map((s) => getVal(pt, s.subject_key));
        const classVals = activeSubjects
          .filter((s) => !hiddenSubjects.has(s.subject_key))
          .map((s) => getClassVal(pt, s.subject_key));
        const periodAvg = avg(vals);
        if (periodAvg !== null) {
          series.push({ val: periodAvg, classVal: avg(classVals), label: pt.label });
        }
      }
    });

    if (series.length === 0) return null;

    const latest = series[series.length - 1];
    const previous = series.length >= 2 ? series[series.length - 2] : null;
    const delta = previous ? Number((latest.val - previous.val).toFixed(2)) : null;
    const vsClass =
      latest.classVal !== null ? Number((latest.val - latest.classVal).toFixed(2)) : null;

    return {
      latestValue: latest.val,
      latestLabel: latest.label,
      previousLabel: previous?.label || null,
      delta,
      classAvg: latest.classVal,
      vsClass,
      periodsCount: series.length,
    };
  }, [periodPoints, selectedSubjectKey, scoreMode, splitAllPart, metricUnit, activeSubjects, hiddenSubjects]);

  const toggleSubjectVisibility = (key: string) => {
    setHiddenSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedStudentObj = roster.find((s) => s.student_id === effectiveStudentId);
  const selectedSubjectName =
    selectedSubjectKey === "all"
      ? "ทุกรายวิชา"
      : activeSubjects.find((s) => s.subject_key === selectedSubjectKey)?.subject_name ||
        progress?.subjects.find((s) => s.subject_key === selectedSubjectKey)?.subject_name ||
        "";

  const unitSuffix = metricUnit === "pct" ? "%" : "";

  const tableSubjects =
    selectedSubjectKey === "all"
      ? activeSubjects
      : activeSubjects.filter((s) => s.subject_key === selectedSubjectKey);

  return (
    <div className="space-y-5">
      {/* Filter & Controls Card */}
      <div className="bg-card rounded-2xl border border-border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-500" />
              <span>พัฒนาการนักเรียนรายบุคคล (รายวิชา)</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              ติดตามแนวโน้มคะแนนด้วยกราฟเส้น ทั้งภายในปีการศึกษาและข้ามปีการศึกษา
            </p>
          </div>
          {progress && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/70 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{progress.student.name}</span>
              <span>·</span>
              <span className="tabular-nums">รหัส {progress.student.student_id}</span>
              {selectedStudentObj && (
                <>
                  <span>·</span>
                  <span>{getClassroomName(selectedStudentObj)}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Row 1: Classroom + Search + Student Picker */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label htmlFor="studentprogresssection-field-1" className="block text-xs font-semibold text-muted-foreground mb-1">
              ห้องเรียน (ภาคเรียนที่เลือก)
            </label>
            <select id="studentprogresssection-field-1"
              value={classroomFilter}
              onChange={(e) => setClassroomFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-muted/60 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <option value="all">ทุกห้องเรียน ({roster.length} คน)</option>
              {classrooms.map((cls) => (
                <option key={cls.classroom_id} value={cls.classroom_id}>
                  {getClassroomName(cls)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="studentprogresssection-field-x1" className="block text-xs font-semibold text-muted-foreground mb-1">
              ค้นหานักเรียน
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input id="studentprogresssection-field-x1"
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="พิมพ์ชื่อ หรือรหัสนักเรียน..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-muted/60 border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          <div className="md:col-span-5">
            <label htmlFor="studentprogresssection-field-x2" className="block text-xs font-semibold text-muted-foreground mb-1">
              เลือกนักเรียน ({filteredRoster.length} คน)
            </label>
            <select id="studentprogresssection-field-x2"
              value={effectiveStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              disabled={rosterLoading || filteredRoster.length === 0}
              className="w-full px-3 py-2 rounded-xl bg-muted/60 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50"
            >
              {filteredRoster.length === 0 ? (
                <option value="">ไม่พบนักเรียน</option>
              ) : (
                filteredRoster.map((st) => (
                  <option key={st.student_id} value={st.student_id}>
                    {st.student_number ? `เลขที่ ${st.student_number} · ` : ""}
                    {st.name} ({st.student_id}) — {getClassroomName(st)}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Row 2: Comparison Mode, Score Mode, Unit, Subject */}
        <div className="pt-3 border-t border-border grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          {/* Comparison Mode */}
          <div className="lg:col-span-5">
            <div id="studentprogresssection-group-3" className="block text-xs font-semibold text-muted-foreground mb-1">
              รูปแบบการเปรียบเทียบ
            </div>
            <div role="group" aria-labelledby="studentprogresssection-group-3" className="inline-flex w-full gap-1 p-1 bg-muted rounded-xl border border-border">
              {(
                [
                  { key: "within_year", label: "ภายในปี (เทอม 1-2)" },
                  { key: "across_years_yearly", label: "ข้ามปี (รายปี)" },
                  { key: "across_years_terms", label: "ข้ามปี (ทุกเทอม)" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setComparisonMode(item.key)}
                  className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 whitespace-nowrap ${
                    comparisonMode === item.key
                      ? "bg-card text-indigo-600 dark:text-indigo-400 shadow-sm"
                      : "text-muted-foreground hover:text-foreground bg-transparent"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Academic Year selector (only when within_year) */}
          {comparisonMode === "within_year" && (
            <div className="lg:col-span-2">
              <label htmlFor="studentprogresssection-field-x4" className="block text-xs font-semibold text-muted-foreground mb-1">
                ปีการศึกษา
              </label>
              <select id="studentprogresssection-field-x4"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                disabled={!progress?.academic_years.length}
                className="w-full px-3 py-2 rounded-xl bg-muted/60 border border-border text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {(progress?.academic_years || [currentAcademicYear]).map((yr) => (
                  <option key={yr} value={yr}>
                    ปีการศึกษา {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Subject Selector */}
          <div className={comparisonMode === "within_year" ? "lg:col-span-3" : "lg:col-span-4"}>
            <label htmlFor="studentprogresssection-field-x5" className="block text-xs font-semibold text-muted-foreground mb-1">
              รายวิชา
            </label>
            <select id="studentprogresssection-field-x5"
              value={selectedSubjectKey}
              onChange={(e) => setSelectedSubjectKey(e.target.value)}
              disabled={!progress?.subjects.length}
              className="w-full px-3 py-2 rounded-xl bg-muted/60 border border-border text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <option value="all">ทุกรายวิชา ({activeSubjects.length} วิชา)</option>
              {activeSubjects.map((s) => (
                <option key={s.subject_key} value={s.subject_key}>
                  {s.subject_name}
                </option>
              ))}
            </select>
          </div>

          {/* Metric Unit */}
          <div className={comparisonMode === "within_year" ? "lg:col-span-2" : "lg:col-span-3"}>
            <div id="studentprogresssection-group-6" className="block text-xs font-semibold text-muted-foreground mb-1">
              หน่วยแกน Y
            </div>
            <div role="group" aria-labelledby="studentprogresssection-group-6" className="inline-flex w-full gap-1 p-1 bg-muted rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setMetricUnit("raw")}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                  metricUnit === "raw"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground bg-transparent"
                }`}
              >
                คะแนนดิบ
              </button>
              <button
                type="button"
                onClick={() => setMetricUnit("pct")}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                  metricUnit === "pct"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground bg-transparent"
                }`}
              >
                ร้อยละ (%)
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Score Mode (Total vs Split) + Classroom Average Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              <span>ประเภทคะแนน:</span>
            </span>
            <div className="inline-flex gap-1 p-1 bg-muted rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setScoreMode("total")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                  scoreMode === "total"
                    ? "bg-card text-indigo-600 dark:text-indigo-400 shadow-sm"
                    : "text-muted-foreground hover:text-foreground bg-transparent"
                }`}
              >
                คะแนนรวม
              </button>
              <button
                type="button"
                onClick={() => setScoreMode("split")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                  scoreMode === "split"
                    ? "bg-card text-indigo-600 dark:text-indigo-400 shadow-sm"
                    : "text-muted-foreground hover:text-foreground bg-transparent"
                }`}
              >
                แยกคะแนนเก็บ / สอบ
              </button>
            </div>

            {scoreMode === "split" && selectedSubjectKey === "all" && (
              <div className="inline-flex gap-1 p-1 bg-muted/70 rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setSplitAllPart("midterm")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                    splitAllPart === "midterm"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground bg-transparent"
                  }`}
                >
                  เฉพาะคะแนนเก็บ
                </button>
                <button
                  type="button"
                  onClick={() => setSplitAllPart("final")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border-0 ${
                    splitAllPart === "final"
                      ? "bg-amber-500 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground bg-transparent"
                  }`}
                >
                  เฉพาะคะแนนสอบ
                </button>
              </div>
            )}
          </div>

          {selectedSubjectKey !== "all" && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showClassAvg}
                onChange={(e) => setShowClassAvg(e.target.checked)}
                className="rounded border-border text-indigo-600 focus:ring-indigo-500"
              />
              <span>แสดงเส้นประค่าเฉลี่ยห้องเรียน</span>
            </label>
          )}
        </div>
      </div>

      {/* Loading / Empty States */}
      {rosterLoading || progressLoading ? (
        <div className="py-16 text-center bg-card rounded-2xl border border-border">
          <div className="w-8 h-8 border-4 border-indigo-200 dark:border-indigo-500/30 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-muted-foreground font-semibold text-sm">
            กำลังโหลดข้อมูลพัฒนาการนักเรียน...
          </p>
        </div>
      ) : !progress || periodPoints.length === 0 ? (
        <div className="py-14 text-center bg-muted rounded-2xl border border-dashed border-border">
          <AlertCircle className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2.5" />
          <div className="text-sm font-semibold text-foreground">
            ยังไม่มีข้อมูลคะแนนสำหรับตัวกรองที่เลือก
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            ลองเลือกนักเรียนคนอื่น หรือเปลี่ยนปีการศึกษา / โหมดการเปรียบเทียบ
          </p>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          {kpiSummary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>
                    {selectedSubjectKey === "all" ? "ค่าเฉลี่ยล่าสุด" : "คะแนนล่าสุด"}
                  </span>
                  <BookOpen className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-2xl font-extrabold text-foreground mt-1.5 tabular-nums">
                  {kpiSummary.latestValue}
                  {unitSuffix}
                </div>
                <div className="text-xs text-muted-foreground mt-1 truncate">
                  {kpiSummary.latestLabel} · {selectedSubjectName}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>พัฒนาการเทียบช่วงก่อนหน้า</span>
                  {kpiSummary.delta === null || kpiSummary.delta === 0 ? (
                    <Minus className="w-4 h-4 text-muted-foreground" />
                  ) : kpiSummary.delta > 0 ? (
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-rose-500" />
                  )}
                </div>
                <div
                  className={`text-2xl font-extrabold mt-1.5 tabular-nums ${
                    kpiSummary.delta === null || kpiSummary.delta === 0
                      ? "text-foreground"
                      : kpiSummary.delta > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {kpiSummary.delta === null
                    ? "—"
                    : `${kpiSummary.delta > 0 ? "+" : ""}${kpiSummary.delta}${unitSuffix}`}
                </div>
                <div className="text-xs text-muted-foreground mt-1 truncate">
                  {kpiSummary.previousLabel
                    ? `เทียบกับ ${kpiSummary.previousLabel}`
                    : "มีข้อมูลเพียง 1 ช่วงเวลา"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>เทียบค่าเฉลี่ยห้องเรียน</span>
                  <Users className="w-4 h-4 text-blue-500" />
                </div>
                <div
                  className={`text-2xl font-extrabold mt-1.5 tabular-nums ${
                    kpiSummary.vsClass === null
                      ? "text-foreground"
                      : kpiSummary.vsClass >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {kpiSummary.vsClass === null
                    ? "—"
                    : `${kpiSummary.vsClass > 0 ? "+" : ""}${kpiSummary.vsClass}${unitSuffix}`}
                </div>
                <div className="text-xs text-muted-foreground mt-1 truncate">
                  {kpiSummary.classAvg !== null
                    ? `เฉลี่ยห้อง ${kpiSummary.classAvg}${unitSuffix}`
                    : "ไม่มีข้อมูลค่าเฉลี่ยห้อง"}
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>ประวัติข้อมูลในระบบ</span>
                  <Calendar className="w-4 h-4 text-purple-500" />
                </div>
                <div className="text-2xl font-extrabold text-foreground mt-1.5 tabular-nums">
                  {progress.terms.length} เทอม
                </div>
                <div className="text-xs text-muted-foreground mt-1 truncate">
                  {progress.academic_years.length} ปีการศึกษา · {progress.subjects.length} รายวิชา
                </div>
              </div>
            </div>
          )}

          {/* Line Chart Card */}
          <div className="bg-card rounded-2xl border border-border p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-foreground">
                  กราฟเส้นพัฒนาการ — {selectedSubjectName}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {comparisonMode === "within_year"
                    ? `เปรียบเทียบระหว่างภาคเรียนในปีการศึกษา ${selectedYear}`
                    : comparisonMode === "across_years_yearly"
                    ? "เปรียบเทียบค่าเฉลี่ยรายปีการศึกษา"
                    : "เปรียบเทียบต่อเนื่องทุกภาคเรียนข้ามปีการศึกษา"}
                  {" · "}
                  {scoreMode === "total"
                    ? "คะแนนรวม"
                    : selectedSubjectKey !== "all"
                    ? "แยกคะแนนเก็บ / คะแนนสอบ"
                    : splitAllPart === "midterm"
                    ? "เฉพาะคะแนนเก็บ (กลางภาค)"
                    : "เฉพาะคะแนนสอบ (ปลายภาค)"}
                </p>
              </div>
              {periodPoints.length === 1 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  พบข้อมูล 1 ช่วงเวลา (เมื่อมีเทอม/ปีถัดไป เส้นกราฟจะเชื่อมให้อัตโนมัติ)
                </span>
              )}
            </div>

            {/* Interactive subject toggle pills when viewing all subjects */}
            {selectedSubjectKey === "all" && activeSubjects.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeSubjects.map((subj) => {
                  const isHidden = hiddenSubjects.has(subj.subject_key);
                  const color = subjectColorMap.get(subj.subject_key) || "#6366f1";
                  return (
                    <button
                      key={subj.subject_key}
                      type="button"
                      onClick={() => toggleSubjectVisibility(subj.subject_key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                        isHidden
                          ? "bg-muted/50 text-muted-foreground border-border opacity-55"
                          : "bg-card text-foreground border-border shadow-xs"
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span>{subj.subject_name}</span>
                      {isHidden ? (
                        <EyeOff className="w-3 h-3 opacity-70" />
                      ) : (
                        <Eye className="w-3 h-3 opacity-50" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="w-full h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 24, left: 0, bottom: 10 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border-hairline)" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 12, fill: "var(--ink-muted)" }}
                    tickMargin={8}
                  />
                  <YAxis
                    domain={metricUnit === "pct" ? [0, 100] : ["auto", "auto"]}
                    tick={{ fontSize: 12, fill: "var(--ink-muted)" }}
                    tickFormatter={(v) => `${v}${unitSuffix}`}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value: unknown, name: unknown) => {
                      if (value === null || value === undefined) return ["—", String(name)];
                      return [`${value}${unitSuffix}`, String(name)];
                    }}
                    labelFormatter={(label, payload) => {
                      const cls = payload?.[0]?.payload?.classroom;
                      return cls ? `${label} (${cls})` : String(label);
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />

                  {selectedSubjectKey !== "all" ? (
                    scoreMode === "total" ? (
                      <>
                        <Area
                          type="monotone"
                          dataKey="student_total"
                          name={`คะแนนรวม (${progress.student.name})`}
                          stroke="var(--accent)"
                          fill="var(--accent)"
                          fillOpacity={0.12}
                          strokeWidth={2.5}
                          dot={{ r: 4.5, fill: "var(--accent)" }}
                          activeDot={{ r: 6.5 }}
                          connectNulls
                        />
                        {showClassAvg && (
                          <Line
                            type="monotone"
                            dataKey="class_total"
                            name="ค่าเฉลี่ยห้องเรียน"
                            stroke="#0284c7"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            dot={{ r: 4, fill: "#0284c7" }}
                            activeDot={{ r: 6 }}
                            connectNulls
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <Line
                          type="monotone"
                          dataKey="student_midterm"
                          name="คะแนนเก็บ (นักเรียน)"
                          stroke="#3b82f6"
                          strokeWidth={3}
                          dot={{ r: 5, fill: "#3b82f6" }}
                          activeDot={{ r: 7 }}
                          connectNulls
                        />
                        <Line
                          type="monotone"
                          dataKey="student_final"
                          name="คะแนนสอบ (นักเรียน)"
                          stroke="#f59e0b"
                          strokeWidth={3}
                          dot={{ r: 5, fill: "#f59e0b" }}
                          activeDot={{ r: 7 }}
                          connectNulls
                        />
                        {showClassAvg && (
                          <>
                            <Line
                              type="monotone"
                              dataKey="class_midterm"
                              name="เฉลี่ยห้อง (เก็บ)"
                              stroke="#93c5fd"
                              strokeWidth={2}
                              strokeDasharray="6 4"
                              dot={{ r: 3.5, fill: "#93c5fd" }}
                              connectNulls
                            />
                            <Line
                              type="monotone"
                              dataKey="class_final"
                              name="เฉลี่ยห้อง (สอบ)"
                              stroke="#fcd34d"
                              strokeWidth={2}
                              strokeDasharray="6 4"
                              dot={{ r: 3.5, fill: "#fcd34d" }}
                              connectNulls
                            />
                          </>
                        )}
                      </>
                    )
                  ) : (
                    activeSubjects
                      .filter((subj) => !hiddenSubjects.has(subj.subject_key))
                      .map((subj) => {
                        const color = subjectColorMap.get(subj.subject_key) || "#6366f1";
                        return (
                          <Line
                            key={subj.subject_key}
                            type="monotone"
                            dataKey={subj.subject_key}
                            name={subj.subject_name}
                            stroke={color}
                            strokeWidth={2.5}
                            dot={{ r: 4.5, fill: color }}
                            activeDot={{ r: 6.5 }}
                            connectNulls
                          />
                        );
                      })
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Progress Summary Table */}
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-foreground">
                  ตารางสรุปพัฒนาการรายวิชา
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  คลิกที่ชื่อรายวิชาเพื่อเจาะดูกราฟเดี่ยวพร้อมเส้นเปรียบเทียบค่าเฉลี่ยห้องเรียน
                </p>
              </div>
              {selectedSubjectKey !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedSubjectKey("all")}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline bg-transparent border-0 cursor-pointer"
                >
                  ดูทุกรายวิชา
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-muted/60 text-muted-foreground text-xs font-bold border-b border-border">
                    <th className="px-4 py-3 whitespace-nowrap">รายวิชา</th>
                    {periodPoints.map((pt) => (
                      <th key={pt.key} className="px-4 py-3 text-right whitespace-nowrap">
                        <div>{pt.label}</div>
                        {pt.classroomLabel && (
                          <div className="text-xs font-normal opacity-75">
                            {pt.classroomLabel}
                          </div>
                        )}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right whitespace-nowrap">พัฒนาการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tableSubjects.map((subj) => {
                    const color = subjectColorMap.get(subj.subject_key) || "#6366f1";
                    const valuesInOrder = periodPoints
                      .map((pt) => {
                        const e = pt.bySubject.get(subj.subject_key);
                        if (!e) return null;
                        return metricUnit === "pct" ? e.total_pct : e.total;
                      })
                      .filter((v): v is number => v !== null);

                    const diff =
                      valuesInOrder.length >= 2
                        ? Number(
                            (
                              valuesInOrder[valuesInOrder.length - 1] -
                              valuesInOrder[valuesInOrder.length - 2]
                            ).toFixed(2)
                          )
                        : null;

                    return (
                      <tr
                        key={subj.subject_key}
                        onClick={() => setSelectedSubjectKey(subj.subject_key)}
                        className="hover:bg-muted/40 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span>{subj.subject_name}</span>
                          </div>
                        </td>

                        {periodPoints.map((pt) => {
                          const entry = pt.bySubject.get(subj.subject_key);
                          if (!entry) {
                            return (
                              <td
                                key={pt.key}
                                className="px-4 py-3 text-right text-muted-foreground/50 tabular-nums"
                              >
                                —
                              </td>
                            );
                          }

                          const mainVal = metricUnit === "pct" ? entry.total_pct : entry.total;
                          const classVal =
                            metricUnit === "pct"
                              ? entry.class_avg_total_pct
                              : entry.class_avg_total;

                          return (
                            <td key={pt.key} className="px-4 py-3 text-right tabular-nums">
                              <div className="font-bold text-foreground">
                                {mainVal}
                                {unitSuffix}
                              </div>
                              {scoreMode === "split" ? (
                                <div className="text-xs text-muted-foreground">
                                  เก็บ{" "}
                                  {metricUnit === "pct"
                                    ? entry.midterm_pct !== null
                                      ? `${entry.midterm_pct}%`
                                      : "—"
                                    : entry.midterm ?? "—"}
                                  {" · "}สอบ{" "}
                                  {metricUnit === "pct"
                                    ? entry.final_pct !== null
                                      ? `${entry.final_pct}%`
                                      : "—"
                                    : entry.final ?? "—"}
                                </div>
                              ) : (
                                classVal !== null && (
                                  <div className="text-xs text-muted-foreground">
                                    ห้อง {classVal}
                                    {unitSuffix}
                                  </div>
                                )
                              )}
                            </td>
                          );
                        })}

                        <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                          {diff === null ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : diff > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              <TrendingUp className="w-3 h-3" />+{diff}
                              {unitSuffix}
                            </span>
                          ) : diff < 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                              <TrendingDown className="w-3 h-3" />
                              {diff}
                              {unitSuffix}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-muted text-muted-foreground">
                              <Minus className="w-3 h-3" />0
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
