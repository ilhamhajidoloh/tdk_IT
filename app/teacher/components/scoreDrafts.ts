// Grade-entry state is split in two: saved scores are derived from the server's
// grade rows, and drafts hold only the rows the teacher has changed. Reloading
// server data can therefore never overwrite something still being typed.
import type { DBGrade, RowScore } from "./types";

export type ScoreRows = Record<string, RowScore>;

export function toSavedRow(grade: DBGrade | undefined, combined: boolean): RowScore {
  if (combined) {
    return {
      midterm: grade ? String((grade.midterm_score ?? 0) + (grade.final_score ?? 0)) : "",
      final: "0",
    };
  }
  return {
    midterm: grade?.midterm_score != null ? String(grade.midterm_score) : "",
    final: grade?.final_score != null ? String(grade.final_score) : "",
  };
}

const sameRow = (a: RowScore, b: RowScore) => a.midterm === b.midterm && a.final === b.final;

/**
 * Runs a "previous rows → next rows" updater against saved + drafts, and keeps
 * only the rows the updater actually touched. A row edited back to its saved
 * value stops being a draft.
 */
export function applyDraftUpdate(
  drafts: ScoreRows,
  saved: ScoreRows,
  updater: (prev: ScoreRows) => ScoreRows,
): ScoreRows {
  const merged = { ...saved, ...drafts };
  const updated = updater(merged);
  const next = { ...drafts };
  for (const [studentId, row] of Object.entries(updated)) {
    if (row === merged[studentId]) continue;
    if (saved[studentId] && sameRow(row, saved[studentId])) delete next[studentId];
    else next[studentId] = row;
  }
  return next;
}

/**
 * Drops the drafts that were successfully written. A row the teacher changed
 * again while the request was in flight is kept.
 */
export function dropSentDrafts(drafts: ScoreRows, sent: ScoreRows): ScoreRows {
  const next = { ...drafts };
  for (const [studentId, row] of Object.entries(sent)) {
    if (next[studentId] && sameRow(next[studentId], row)) delete next[studentId];
  }
  return next;
}
