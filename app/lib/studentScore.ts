// Pure rules for reading one subject's scores. A score nobody has entered yet is
// not a zero: the subject waits, and is left out of GPA, totals and pass/fail.

export interface ScoredSubject {
  midterm_max_score?: number | string | null;
  final_max_score?: number | string | null;
  subject_type?: string | null;
  score_display_mode?: string | null;
}

export interface EnteredScores {
  midterm_score: number | null;
  final_score: number | null;
}

/** "unscored" is a subject that does not collect scores at all. */
export type ScoreStatus = "graded" | "pending" | "unscored";

export function assessScore(
  grade: EnteredScores | undefined,
  subject: ScoredSubject | undefined,
  defaults: { midterm: number; final: number },
) {
  const isActivity = subject?.subject_type === "activity";
  // Activities have no term default: an unset maximum means nothing to collect.
  const maxOf = (value: number | string | null | undefined, fallback: number) =>
    value === null || value === undefined || value === "" ? (isActivity ? 0 : fallback) : Number(value);
  const midMax = maxOf(subject?.midterm_max_score, defaults.midterm);
  const finMax = maxOf(subject?.final_max_score, defaults.final);
  const max = midMax + finMax;

  const mid = grade?.midterm_score ?? null;
  const fin = grade?.final_score ?? null;
  // A combined activity is entered as one total.
  const missing = isActivity && subject?.score_display_mode === "combined"
    ? mid === null && fin === null
    : (midMax > 0 && mid === null) || (finMax > 0 && fin === null);

  const status: ScoreStatus = max <= 0 ? "unscored" : missing ? "pending" : "graded";
  const total = (mid ?? 0) + (fin ?? 0);

  return { status, mid, fin, midMax, finMax, max, total, percent: status === "graded" ? (total / max) * 100 : 0 };
}

/** School grade scale. Takes the exact percentage, so 79.999 is still 3.5. */
export function gradePoint(percent: number): number {
  if (percent >= 80) return 4;
  if (percent >= 75) return 3.5;
  if (percent >= 70) return 3;
  if (percent >= 65) return 2.5;
  if (percent >= 60) return 2;
  if (percent >= 55) return 1.5;
  if (percent >= 50) return 1;
  return 0;
}

/** Two decimals, cut rather than rounded, so a shown percentage never reaches a grade it has not. */
export function truncatePercent(percent: number): number {
  // The epsilon absorbs floating point error such as 56.99999999999999.
  return Math.floor(percent * 100 + 1e-6) / 100;
}

export function formatPercent(percent: number | null | undefined): string {
  return percent === null || percent === undefined || Number.isNaN(percent) ? "—" : `${truncatePercent(percent).toFixed(2)}%`;
}

export interface AssignedSubject extends ScoredSubject {
  name: string;
  credit_hours?: number | string | null;
  classroom_ids?: string[] | null;
  score_disabled_classroom_ids?: string[] | null;
}

export interface SubjectScore<S, G> {
  subject: S;
  grade: G | undefined;
}

const nameKey = (name: string | null | undefined) => name?.trim().toLowerCase() ?? "";

/**
 * The subjects of one term that count for one student: every subject assigned to
 * their classroom, plus any they already have a score row for. A subject without
 * a row is still waiting for scores, so it must not disappear.
 * `subjects` and `grades` must already be limited to that term and student.
 */
export function studentSubjects<S extends AssignedSubject, G extends EnteredScores & { subject: string }>(
  subjects: S[],
  grades: G[],
  classroomId: string | null | undefined,
): SubjectScore<S, G>[] {
  const gradeByName = new Map(grades.map(grade => [nameKey(grade.subject), grade]));
  const rows = new Map<string, SubjectScore<S, G>>();
  for (const subject of subjects) {
    const key = nameKey(subject.name);
    if (rows.has(key)) continue;
    const disabled = !!classroomId && !!subject.score_disabled_classroom_ids?.includes(classroomId);
    if (disabled && subject.subject_type === "activity") continue;
    const grade = gradeByName.get(key);
    const assigned = !!classroomId && !disabled && !!subject.classroom_ids?.includes(classroomId);
    if (grade || assigned) rows.set(key, { subject, grade });
  }
  return [...rows.values()];
}

export interface ScoreSummary {
  total: number;
  max: number;
  /** Total over maximum of the finished subjects; null when none is finished. */
  percentage: number | null;
  /** Academic subjects only; null when none is finished. */
  gpa: number | null;
  credits: number;
  points: number;
  graded: number;
  /** Subjects still missing a score. Such a student is not ranked. */
  pending: number;
}

export function summarizeScores<S extends ScoredSubject & { credit_hours?: number | string | null }>(
  rows: { subject: S | undefined; grade: EnteredScores | undefined }[],
  defaults: { midterm: number; final: number },
  { includeActivities = true }: { includeActivities?: boolean } = {},
): ScoreSummary {
  let total = 0, max = 0, points = 0, credits = 0, graded = 0, pending = 0;
  for (const { subject, grade } of rows) {
    const isActivity = subject?.subject_type === "activity";
    if (isActivity && !includeActivities) continue;
    const result = assessScore(grade, subject, defaults);
    if (result.status === "pending") pending++;
    if (result.status !== "graded") continue;
    total += result.total;
    max += result.max;
    graded++;
    if (isActivity) continue;
    const hours = Number(subject?.credit_hours) || 1;
    points += gradePoint(result.percent) * hours;
    credits += hours;
  }
  return {
    total, max, points, credits, graded, pending,
    percentage: max > 0 ? (total / max) * 100 : null,
    gpa: credits > 0 ? points / credits : null,
  };
}

/**
 * Folds the rows of several terms into one row per subject, with the maxima added
 * up. A part that any of those terms is still waiting for stays empty.
 */
export function combineTerms<S extends AssignedSubject, G extends EnteredScores>(
  terms: { rows: SubjectScore<S, G>[]; defaults: { midterm: number; final: number } }[],
): { subject: S; grade: EnteredScores }[] {
  const merged = new Map<string, { subject: S; midMax: number; finMax: number; mid: number; fin: number; midMissing: boolean; finMissing: boolean }>();
  for (const { rows, defaults } of terms) {
    for (const { subject, grade } of rows) {
      const key = nameKey(subject.name);
      const entry = merged.get(key) ?? { subject, midMax: 0, finMax: 0, mid: 0, fin: 0, midMissing: false, finMissing: false };
      const result = assessScore(grade, subject, defaults);
      entry.subject = subject;
      entry.midMax += result.midMax;
      entry.finMax += result.finMax;
      entry.mid += result.mid ?? 0;
      entry.fin += result.fin ?? 0;
      // An activity entered as one total may sit in either column from term to term.
      const singleTotal = subject.subject_type === "activity" && subject.score_display_mode === "combined";
      entry.midMissing ||= singleTotal ? result.status === "pending" : result.midMax > 0 && result.mid === null;
      entry.finMissing ||= singleTotal ? result.status === "pending" : result.finMax > 0 && result.fin === null;
      merged.set(key, entry);
    }
  }
  return [...merged.values()].map(entry => ({
    subject: { ...entry.subject, midterm_max_score: entry.midMax, final_max_score: entry.finMax },
    grade: { midterm_score: entry.midMissing ? null : entry.mid, final_score: entry.finMissing ? null : entry.fin },
  }));
}

/** Sort key that puts students without a rank last. */
export function rankOrder(rank: number | null | undefined): number {
  return rank ?? Number.MAX_SAFE_INTEGER;
}

/** Places for the eligible items: ties share a place and the next one is skipped. */
export function rankByScore<T>(
  items: T[],
  eligible: (item: T) => boolean,
  percentage: (item: T) => number,
  total: (item: T) => number,
): Map<T, number> {
  const sorted = items.filter(eligible).sort((a, b) => percentage(b) - percentage(a) || total(b) - total(a));
  const places = new Map<T, number>();
  let place = 0;
  sorted.forEach((item, index) => {
    if (index === 0 || percentage(item) !== percentage(sorted[index - 1])) place = index + 1;
    places.set(item, place);
  });
  return places;
}
