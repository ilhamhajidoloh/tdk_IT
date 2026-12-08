import { NextRequest, NextResponse } from "next/server";
import { assertRowsInSchool } from "@/app/lib/schoolScope";
import pool from "@/app/lib/db";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { requirePermission, requireAnyPermission } from "@/app/lib/permissions/middleware";

export async function GET(req: NextRequest) {
  const permError = await requireAnyPermission(
    req,
    "classrooms.view",
    "students.view",
    "subjects.view",
    "schedules.view",
    "scores.view",
    "attendance.view"
  );
  if (permError) return permError;
  const context = await getSchoolContext(req);
  let schoolId = context?.schoolId;

  const requestedSchoolId = req.nextUrl.searchParams.get("schoolId") || req.nextUrl.searchParams.get("school_id");

  if (context?.isSuperAdmin) {
    schoolId = requestedSchoolId || schoolId;
  } else if (requestedSchoolId && requestedSchoolId !== schoolId) {
    // Non-super admin cannot request data from other schools
    return NextResponse.json({ error: "Forbidden: Cannot access other school's data" }, { status: 403 });
  }
  if (!schoolId) schoolId = "00000000-0000-0000-0000-000000000001";

  const settingId = req.nextUrl.searchParams.get("settingId");
  if (!settingId) {
    return NextResponse.json(
      { error: "settingId is required to load classrooms for a specific academic year and term" },
      { status: 400 }
    );
  }

  const result = await pool.query(
      `SELECT c.*, s.academic_year, s.term,
        COALESCE((SELECT array_agg(cht.teacher_id::text ORDER BY u.username) FROM classroom_homeroom_teachers cht JOIN users u ON u.id = cht.teacher_id WHERE cht.classroom_id = c.id), ARRAY[]::text[]) AS homeroom_teacher_ids,
        COALESCE((SELECT array_agg(u.username ORDER BY u.username) FROM classroom_homeroom_teachers cht JOIN users u ON u.id = cht.teacher_id WHERE cht.classroom_id = c.id), ARRAY[]::text[]) AS homeroom_teacher_names,
        (SELECT COUNT(*)::int FROM classroom_students cs WHERE cs.classroom_id = c.id AND cs.setting_id = c.setting_id) AS student_count
       FROM classrooms c
       LEFT JOIN system_settings s ON c.setting_id = s.id
       WHERE (c.school_id = $1 OR c.school_id IS NULL) AND c.setting_id = $2
       ORDER BY c.name`,
      [schoolId, settingId]
    );

  return NextResponse.json(result.rows);
}

export async function POST(req: NextRequest) {
  const permError = await requirePermission(req, "classrooms.create");
  if (permError) return permError;

  const context = await getSchoolContext(req);
  const schoolId = context?.schoolId || "00000000-0000-0000-0000-000000000001";

  const { name, name_thai, name_rumi, name_jawi, setting_id, is_graduating } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก"));
  if (refScopeError) return refScopeError;
  if (!name?.trim() || !setting_id) {
    return NextResponse.json({ error: "Missing required fields: name, setting_id" }, { status: 400 });
  }

  const isGraduating = Boolean(is_graduating);
  if (isGraduating) {
    // Only one classroom per term per school can be the graduating classroom.
    await pool.query(
      "UPDATE classrooms SET is_graduating = false WHERE setting_id = $1 AND (school_id = $2 OR school_id IS NULL)",
      [setting_id, schoolId]
    );
  }

  const result = await pool.query(
    "INSERT INTO classrooms (name, name_thai, name_rumi, name_jawi, setting_id, school_id, is_graduating) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
    [name.trim(), name_thai || null, name_rumi || null, name_jawi || null, setting_id, schoolId, isGraduating]
  );
  return NextResponse.json(result.rows[0], { status: 201 });
}
