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
