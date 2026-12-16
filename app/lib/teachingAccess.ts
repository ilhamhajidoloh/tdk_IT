import pool from "./db";

export interface TeachingRecords {
  subjectId: string | number;
  /** students.student_id codes, as stored in attendance and evaluation records. */
  studentIds: string[];
  schoolId: string;
  classroomId?: string | number;
}

export type RecordAccess =
  | { ok: true; term: string; academicYear: string; isOpen: boolean }
  | { ok: false; error: string };

/**
 * Confirms every student is in a classroom that takes this subject in the
 * subject's term, and returns that term so the caller can check the request.
 */
export async function checkTeachingRecords(records: TeachingRecords): Promise<RecordAccess> {
  const studentIds = Array.from(new Set(records.studentIds.map(String)));
  const result = await pool.query(
    `SELECT st.student_id,
            ss.term::text AS term,
            ss.academic_year::text AS academic_year,
            (now() AT TIME ZONE 'Asia/Bangkok')::date BETWEEN ss.start_date AND ss.end_date AS is_open
       FROM subjects s
       JOIN system_settings ss ON ss.id = s.setting_id
       JOIN subject_classrooms sc ON sc.subject_id = s.id
       JOIN classroom_students cs ON cs.classroom_id = sc.classroom_id
         AND cs.setting_id = s.setting_id
       JOIN students st ON st.id = cs.student_id
      WHERE s.id::text = $1
        AND st.student_id = ANY($2)
        AND (st.school_id = $3 OR st.school_id IS NULL)
        AND ($4::text IS NULL OR cs.classroom_id::text = $4)`,
    [String(records.subjectId), studentIds, records.schoolId, records.classroomId == null ? null : String(records.classroomId)],
  );

  const found = new Set(result.rows.map(row => String(row.student_id)));
  if (studentIds.length === 0 || studentIds.some(id => !found.has(id))) {
    return { ok: false, error: "มีนักเรียนที่ไม่ได้อยู่ในห้องที่เรียนวิชานี้" };
  }

  const { term, academic_year, is_open } = result.rows[0];
  return { ok: true, term: `${term}/${academic_year}`, academicYear: academic_year, isOpen: is_open === true };
}
