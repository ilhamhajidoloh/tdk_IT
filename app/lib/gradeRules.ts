// Pure score rules for the grades API, kept free of I/O so they can be tested.

export interface ScoreLimits {
  midtermMax: number;
  finalMax: number;
  /** Activity subject entered as one total, stored in midterm_score. */
  combined: boolean;
}

export interface ScorePair {
  midterm: number | null;
  final: number | null;
}

/** Returns null for an empty score and undefined for one that is not a number. */
export function parseScore(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return undefined;
  const score = Number(value);
  return Number.isFinite(score) ? score : undefined;
}

/**
 * Returns the reason a score pair is not allowed, or null when it is.
 * A value identical to the stored one is accepted even if it is now over the
 * limit, so filling in the other half of an old record still works.
 */
export function checkScores(next: ScorePair, limits: ScoreLimits, stored?: ScorePair): string | null {
  const { midterm, final } = next;
  const changed = {
    midterm: midterm !== (stored?.midterm ?? null),
    final: final !== (stored?.final ?? null),
  };

  if ((changed.midterm && midterm !== null && midterm < 0) || (changed.final && final !== null && final < 0)) {
    return "คะแนนต้องไม่ติดลบ";
  }

  if (limits.combined) {
    const max = limits.midtermMax + limits.finalMax;
    const total = (midterm ?? 0) + (final ?? 0);
    return (changed.midterm || changed.final) && total > max ? `คะแนนรวมต้องไม่เกิน ${max}` : null;
  }

  if (changed.midterm && midterm !== null && midterm > limits.midtermMax) {
    return `คะแนนเก็บต้องไม่เกิน ${limits.midtermMax}`;
  }
  if (changed.final && final !== null && final > limits.finalMax) {
    return `คะแนนสอบต้องไม่เกิน ${limits.finalMax}`;
  }
  return null;
}
