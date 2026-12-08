import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { assertRowsInSchool, scopedSchoolId, DEFAULT_SCHOOL_ID } from "@/app/lib/schoolScope";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const permError = await requirePermission(req, "classrooms.manage_students");
  if (permError) return permError;

  const { id: classroom_id } = await params;
  const scopeSchoolId = scopedSchoolId(await getSchoolContext(req));
  const { student_ids } = await req.json();

  if (!Array.isArray(student_ids)) {
    return NextResponse.json({ error: "Invalid student_ids array" }, { status: 400 });
  }

  try {
    if (student_ids.length > 0) {
      const classroomRes = await pool.query("SELECT setting_id, school_id FROM classrooms WHERE id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)", [classroom_id, scopeSchoolId]);
      if (classroomRes.rows.length === 0) {
        return NextResponse.json({ error: "Classroom not found" }, { status: 404 });
      }
      const settingId = classroomRes.rows[0].setting_id;
      // Use the classroom's own school so rows stay consistent even for a super admin.
      const schoolId = classroomRes.rows[0].school_id || scopeSchoolId || DEFAULT_SCHOOL_ID;

      const studentScopeError = await assertRowsInSchool(req, "students", student_ids, "Student not found");
      if (studentScopeError) return studentScopeError;

      for (const studentId of student_ids) {
        await pool.query(
          `INSERT INTO classroom_students (student_id, classroom_id, setting_id, school_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (student_id, setting_id)
           DO UPDATE SET classroom_id = excluded.classroom_id, school_id = excluded.school_id`,
          [studentId, classroom_id, settingId, schoolId]
        );
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error bulk assigning students:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
