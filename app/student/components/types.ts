export interface DBUser {
  id: string;
  firebase_uid?: string;
  username: string;
  role: "super_admin" | "admin" | "teacher" | "student";
  school_id?: string;
  student_id?: string;
  homeroom_classroom_id?: string;
  subjects?: string[];
  email?: string | null;
  is_clerical?: boolean;
  status?: "active" | "graduated" | "resigned" | "disabled" | "expired";
  resigned_at?: string | null;
  resignation_reason?: string | null;
}

export interface DBStudent {
  id: string;
  name: string;
  student_id: string;
  classroom_id: string | null;
  student_number?: number | null;
  status?: "active" | "graduated" | "resigned" | "expired";
  graduation_year?: string | null;
  status_updated_at?: string | null;
  status_note?: string | null;
  enrollment_date?: string | null;
  graduation_date?: string | null;
}
export interface DBGrade { id: string; student_id: string; subject: string; midterm_score: number | null; final_score: number | null; term: string; }
export interface DBClassroom {
  id: string;
  name: string;
  name_thai?: string | null;
  name_rumi?: string | null;
  name_jawi?: string | null;
  homeroom_teacher_names?: string[];
  homeroom_teacher_ids?: string[];
  is_graduating?: boolean;
}
export interface DBSubject { id: string; name: string; name_rumi?: string | null; name_jawi?: string | null; setting_id?: number | null; midterm_max_score?: number | null; final_max_score?: number | null; subject_type?: "main" | "activity"; credit_hours?: number | null; score_display_mode?: "separate" | "combined"; sort_order?: number | null; classroom_ids?: string[]; score_disabled_classroom_ids?: string[]; }
export interface SchedulePeriod { id: string; setting_id: number | string; period_no: number | string; start_time: string; end_time: string; label?: string | null; is_break?: boolean; }
export interface ScheduleEntry {
  id: string; classroom_id: string; classroom_name: string;
  classroom_name_thai?: string | null; classroom_name_rumi?: string | null; classroom_name_jawi?: string | null;
  subject_id: string; subject_name: string; teacher_id: string | null; teacher_name: string | null;
  teacher_names?: string[]; teacher_color?: string | null;
  day_of_week: number | string; period_id: string; period_no: number | string; start_time: string; end_time: string; label?: string | null;
}

export interface DaySetting {
  value: number;
  label: string;
  color: string;
}

export const ALL_DAYS: DaySetting[] = [
  { value: 1, label: "จันทร์", color: "bg-muted text-foreground border-border" },
  { value: 2, label: "อังคาร", color: "bg-muted text-foreground border-border" },
  { value: 3, label: "พุธ", color: "bg-muted text-foreground border-border" },
  { value: 4, label: "พฤหัสบดี", color: "bg-muted text-foreground border-border" },
  { value: 5, label: "ศุกร์", color: "bg-muted text-foreground border-border" },
  { value: 6, label: "เสาร์", color: "bg-muted text-foreground border-border" },
  { value: 0, label: "อาทิตย์", color: "bg-muted text-foreground border-border" },
];

export type Tab = "overview" | "grades" | "schedule" | "evaluation" | "news";

const NAV_TAB_ITEMS: { key: Tab; label: string; icon: string }[] = [
  { key: "overview", label: "ข้อมูลของฉัน", icon: "M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
  { key: "grades", label: "ผลการเรียน", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" },
  { key: "schedule", label: "ตารางเรียน", icon: "M8 7V3m8 4V3M4 11h16M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" },
  { key: "evaluation", label: "ผลการประเมิน", icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" },
  { key: "news", label: "ประกาศข่าว", icon: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" },
];

const NAV_TAB_ORDER: Tab[] = [
  "overview",
  "news",
  "schedule",
  "grades",
  "evaluation",
];

export const NAV_TABS = [...NAV_TAB_ITEMS].sort(
  (left, right) => NAV_TAB_ORDER.indexOf(left.key) - NAV_TAB_ORDER.indexOf(right.key),
);

export interface EvaluationTopic {
  id: string;
  name_th: string;
  name_rumi?: string | null;
  name_jawi?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface EvaluationSummaryRow {
  student_id: string;
  category: "character" | "rwt";
  topic_key: string;
  rating: number;
}

export interface GradeInfo {
  letter: string;
  point: string;
  color: string;
  bar: string;
}

export function getGradeInfo(percent: number): GradeInfo {
  if (percent >= 95) return { letter: "A+", point: "4.0", color: "bg-status-ok-soft text-status-ok border-status-ok/30", bar: "bg-status-ok" };
  if (percent >= 80) return { letter: "A", point: "4.0", color: "bg-status-ok-soft text-status-ok border-status-ok/30", bar: "bg-status-ok" };
  if (percent >= 75) return { letter: "B+", point: "3.5", color: "bg-status-ok-soft text-status-ok border-status-ok/30", bar: "bg-status-ok" };
  if (percent >= 70) return { letter: "B", point: "3.0", color: "bg-primary/10 text-primary border-primary/30", bar: "bg-primary" };
  if (percent >= 65) return { letter: "C+", point: "2.5", color: "bg-primary/10 text-primary border-primary/30", bar: "bg-primary" };
  if (percent >= 60) return { letter: "C", point: "2.0", color: "bg-primary/10 text-primary border-primary/30", bar: "bg-primary" };
  if (percent >= 55) return { letter: "D+", point: "1.5", color: "bg-status-warn-soft text-status-warn border-status-warn/30", bar: "bg-status-warn" };
  if (percent >= 50) return { letter: "D", point: "1.0", color: "bg-status-warn-soft text-status-warn border-status-warn/30", bar: "bg-status-warn" };
  return { letter: "F", point: "0.0", color: "bg-status-danger-soft text-status-danger border-status-danger/30", bar: "bg-status-danger" };
}

export const PENDING_STYLE = { color: "bg-muted text-muted-foreground border-border", bar: "bg-muted-foreground/40" };

export interface CombinedActivityResult {
  /** Some activity is still waiting for a score, so there is no result yet. */
  pending?: boolean;
  totalScore: number;
  totalMax: number;
  percent: number;
  pass: boolean;
  label: string;
  color: string;
  bar: string;
}
