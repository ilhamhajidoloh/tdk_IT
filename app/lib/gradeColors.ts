/**
 * The one definition of what colour each letter grade is, shared by every role.
 * A plus grade shares its letter's colour; the letter itself is always shown,
 * so colour is never the only signal.
 */
const GRADE_TONES = {
  A: {
    badge: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40",
    text: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-600 dark:bg-emerald-400",
  },
  B: {
    badge: "bg-blue-100 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-500/40",
    text: "text-blue-700 dark:text-blue-300",
    bar: "bg-blue-600 dark:bg-blue-400",
  },
  C: {
    badge: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40",
    text: "text-amber-700 dark:text-amber-300",
    bar: "bg-amber-600 dark:bg-amber-300",
  },
  D: {
    badge: "bg-orange-100 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-500/40",
    text: "text-orange-700 dark:text-orange-300",
    bar: "bg-orange-700 dark:bg-orange-500",
  },
  F: {
    badge: "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/40",
    text: "text-rose-700 dark:text-rose-300",
    bar: "bg-rose-600 dark:bg-rose-400",
  },
};

/** Takes a letter grade such as "A", "B+" or "F". */
export function gradeTone(letter: string) {
  return GRADE_TONES[letter.charAt(0) as keyof typeof GRADE_TONES] ?? GRADE_TONES.F;
}
