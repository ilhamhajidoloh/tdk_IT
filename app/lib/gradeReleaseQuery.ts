import pool from "./db";
import { isGradeReleased } from "./gradeRelease";

/**
 * The terms whose results a student of this school may see. The school's own
 * setting for a term overrides a shared (school_id IS NULL) one.
 */
export async function getGradeReleaseState(schoolId: string) {
  const result = await pool.query(
    `SELECT id, term, academic_year, school_id, is_grade_released, grade_release_date
       FROM system_settings WHERE school_id = $1 OR school_id IS NULL`,
    [schoolId],
  );
  const termKey = (row: { term: unknown; academic_year: unknown }) => `${row.term}/${row.academic_year}`;
  const ownTerms = new Set(result.rows.filter(row => row.school_id !== null).map(termKey));
  const rows = result.rows.filter(row => row.school_id !== null || !ownTerms.has(termKey(row)));

  const now = Date.now();
  const hiddenTerms = new Set(rows.filter(row => !isGradeReleased(row, now)).map(termKey));
  const open = rows.filter(row => !hiddenTerms.has(termKey(row)));

  return {
    releasedTerms: [...new Set(open.map(termKey))],
    releasedSettingIds: new Set(open.map(row => Number(row.id))),
    hiddenTerms: [...hiddenTerms],
  };
}
