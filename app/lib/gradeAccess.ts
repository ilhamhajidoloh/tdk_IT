import pool from "./db";
import type { SchoolContext } from "./schoolContext";
import { hasAnyPermission } from "./permissions/checker";
import type { ScoreLimits } from "./gradeRules";

/**
 * Full admins, and co-admins granted score editing, may change any grade in
 * their school at any time. Everyone else is limited to subjects they teach,
 * inside the score entry window.
 */
export function canManageAllGrades(context: SchoolContext): boolean {
  if (context.isSuperAdmin || context.role === "admin") return true;
  return context.isCoAdmin && hasAnyPermission(
    { role: context.role, is_co_admin: true, admin_permissions: context.adminPermissions },
    "scores.edit",
    "scores.import",
  );
}

export type GradeAccess =
  | { ok: true; limits: ScoreLimits }
  | { ok: false; error: string };

/** Decides whether this caller may write the grade for student + subject + term. */
export async function checkGradeAccess(
  context: SchoolContext,
  grade: { studentId: string; subject: string; term: string; schoolId: string },
): Promise<GradeAccess> {
  // The subject may be taught to a classroom without collecting grades there,
  // so match the subject through the student's classroom for that term.
  const result = await pool.query(
    `SELECT s.subject_type,
            s.score_display_mode,
            COALESCE(s.midterm_max_score, ss.midterm_max_score, 50) AS midterm_max,
            COALESCE(s.final_max_score, ss.final_max_score, 50) AS final_max,
            (now() AT TIME ZONE 'Asia/Bangkok')::date BETWEEN ss.start_date AND ss.end_date AS is_open,
            (s.teacher_id::text = $5 OR EXISTS (
               SELECT 1 FROM subject_teachers t WHERE t.subject_id = s.id AND t.user_id::text = $5
            )) AS teaches
       FROM subjects s
       JOIN system_settings ss ON ss.id = s.setting_id
       JOIN students st ON st.student_id = $1
         AND (st.school_id = $4 OR st.school_id IS NULL)
       JOIN classroom_students cs ON cs.student_id = st.id
         AND cs.setting_id = s.setting_id
       JOIN subject_classrooms sc ON sc.subject_id = s.id
         AND sc.classroom_id = cs.classroom_id
      WHERE s.name = $2
        AND CONCAT(ss.term, '/', ss.academic_year) = $3
        AND (s.school_id = $4 OR s.school_id IS NULL)
        AND COALESCE(sc.score_enabled, TRUE) = TRUE`,
    [grade.studentId, grade.subject, grade.term, grade.schoolId, context.userId],
  );

  let rows = result.rows;
  if (rows.length === 0) {
    return { ok: false, error: "This subject is not configured to collect scores for the student's classroom" };
  }

  if (!canManageAllGrades(context)) {
    rows = rows.filter(row => row.teaches === true);
    if (rows.length === 0) return { ok: false, error: "คุณไม่ได้สอนวิชานี้ในห้องของนักเรียนคนนี้" };
    rows = rows.filter(row => row.is_open === true);
    if (rows.length === 0) return { ok: false, error: "อยู่นอกช่วงเวลาเปิดรับคะแนน" };
  }

  const subject = rows[0];
  return {
    ok: true,
    limits: {
      midtermMax: Number(subject.midterm_max),
      finalMax: Number(subject.final_max),
      combined: subject.subject_type === "activity" && subject.score_display_mode === "combined",
    },
  };
}
