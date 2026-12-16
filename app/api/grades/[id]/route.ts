import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";
import { assertRowInSchool, DEFAULT_SCHOOL_ID } from "@/app/lib/schoolScope";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { canManageAllGrades, checkGradeAccess } from "@/app/lib/gradeAccess";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "student") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "grades", id, "Grade not found");
  if (scopeError) return scopeError;

  const context = await getSchoolContext(req);
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Admins may also remove rows whose subject is no longer configured.
  if (!canManageAllGrades(context)) {
    const found = await pool.query("SELECT student_id, subject, term, school_id FROM grades WHERE id = $1", [id]);
    const grade = found.rows[0];
    const access = grade && await checkGradeAccess(context, {
      studentId: grade.student_id,
      subject: grade.subject,
      term: grade.term,
      schoolId: grade.school_id || context.schoolId || DEFAULT_SCHOOL_ID,
    });
    if (!access?.ok) {
      return NextResponse.json({ error: access ? access.error : "Grade not found" }, { status: access ? 403 : 404 });
    }
  }

  await pool.query("DELETE FROM grades WHERE id = $1", [id]);
  return NextResponse.json({ success: true });
}
