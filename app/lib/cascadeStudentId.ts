import type { PoolClient } from "pg";

/**
 * Cascades a student's `student_id` change across all tables that reference
 * `students.student_id` as a TEXT key (grades, evaluation_records,
 * attendance_records, attendance_yearly_summaries).
 *
 * Must be called inside an active database transaction (`BEGIN` ... `COMMIT`).
 */
export async function cascadeStudentIdReferences(
  client: PoolClient,
  oldStudentId: string,
  newStudentId: string,
  schoolId?: string | null
): Promise<void> {
  if (!oldStudentId || !newStudentId || oldStudentId === newStudentId) {
    return;
  }

  const schoolFilter = schoolId ? " AND (school_id = $3 OR school_id IS NULL)" : "";
  const params = schoolId ? [newStudentId, oldStudentId, schoolId] : [newStudentId, oldStudentId];

  await client.query(
    `UPDATE grades SET student_id = $1 WHERE student_id = $2${schoolFilter}`,
    params
  );

  await client.query(
    `UPDATE evaluation_records SET student_id = $1 WHERE student_id = $2${schoolFilter}`,
    params
  );

  await client.query(
    `UPDATE attendance_records SET student_id = $1 WHERE student_id = $2${schoolFilter}`,
    params
  );

  // Guard against older databases that may not have attendance_yearly_summaries yet
  const yearlyTable = await client.query(
    `SELECT to_regclass('public.attendance_yearly_summaries') AS tbl`
  );
  if (yearlyTable.rows[0]?.tbl) {
    await client.query(
      `UPDATE attendance_yearly_summaries SET student_id = $1 WHERE student_id = $2${schoolFilter}`,
      params
    );
  }
}
