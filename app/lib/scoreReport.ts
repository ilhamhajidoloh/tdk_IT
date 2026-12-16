// Figures behind the printed score reports, built from the same rules as the
// screens: see studentScore.ts.
import {
  assessScore, combineTerms, studentSubjects, summarizeScores, truncatePercent,
  type AssignedSubject, type EnteredScores, type SubjectScore,
} from "./studentScore";

export interface ReportTerm {
  subjects: AssignedSubject[];
  grades: (EnteredScores & { student_id: string; subject: string })[];
  defaults: { midterm: number; final: number };
  /** The student's classroom in this term; classrooms are per term. */
  classroomOf: (studentCode: string) => string | null | undefined;
}

const nameKey = (name: string | null | undefined) => name?.trim().toLowerCase() ?? "";
const toNumber = (value: number | string | null) => (value === null ? null : Number(value));

function figuresOf(
  rows: SubjectScore<AssignedSubject, EnteredScores>[],
  defaults: { midterm: number; final: number },
  selected: Set<string>,
  includeActivities: boolean,
) {
  const byName = new Map(rows.map(row => [nameKey(row.subject.name), row]));
  // Totals cover the subjects printed; completeness covers every subject the
  // student takes, so a subject left off the page cannot earn a rank early.
  const summary = summarizeScores(rows.filter(row => selected.has(nameKey(row.subject.name))), defaults, { includeActivities });
  const { pending } = summarizeScores(rows, defaults, { includeActivities });

  return {
    total: summary.graded > 0 ? summary.total : null,
    max: summary.max,
    percentage: summary.percentage === null ? null : truncatePercent(summary.percentage),
    gpa: summary.gpa,
    pending,
    complete: pending === 0 && summary.graded > 0,
    /** Undefined when the student does not take the subject. */
    subject: (name: string) => {
      const row = byName.get(nameKey(name));
      return row ? { ...assessScore(row.grade, row.subject, defaults), grade: row.grade } : undefined;
    },
  };
}

/** `terms` is one term, or the terms of a year in order. */
export function buildScoreReport(
  terms: ReportTerm[],
  { selectedNames, includeActivities }: { selectedNames: string[]; includeActivities: boolean },
) {
  const selected = new Set(selectedNames.map(nameKey));
  const gradeIndex = terms.map(term => {
    const index = new Map<string, ReportTerm["grades"]>();
    for (const grade of term.grades) {
      const list = index.get(grade.student_id) ?? [];
      list.push({ ...grade, midterm_score: toNumber(grade.midterm_score), final_score: toNumber(grade.final_score) });
      index.set(grade.student_id, list);
    }
    return index;
  });
  // An activity nobody has any score for is not being scored, and counts as passed.
  const scoredNames = new Set(terms.flatMap(term => term.grades
    .filter(grade => grade.midterm_score !== null || grade.final_score !== null)
    .map(grade => nameKey(grade.subject))));

  return (studentCode: string) => {
    const termRows = terms.map((term, i) => {
      const classroomId = term.classroomOf(studentCode);
      return classroomId
        ? studentSubjects(term.subjects, gradeIndex[i].get(studentCode) ?? [], classroomId)
        : [];
    });
    const overall = terms.length > 1
      ? figuresOf(combineTerms(terms.map((term, i) => ({ rows: termRows[i], defaults: term.defaults }))), { midterm: 0, final: 0 }, selected, includeActivities)
      : figuresOf(termRows[0] ?? [], terms[0].defaults, selected, includeActivities);

    return {
      overall,
      terms: terms.map((term, i) => figuresOf(termRows[i], term.defaults, selected, includeActivities)),
      activityResult: (name: string): "pass" | "fail" | "pending" => {
        const result = overall.subject(name);
        if (!scoredNames.has(nameKey(name)) || !result || result.status === "unscored") return "pass";
        if (result.status === "pending") return "pending";
        return result.percent >= 50 ? "pass" : "fail";
      },
    };
  };
}
