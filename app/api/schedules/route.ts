import { NextRequest, NextResponse } from "next/server";
import { assertRowsInSchool } from "@/app/lib/schoolScope";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { verifyUser } from "@/app/lib/verifyUser";
import pool from "@/app/lib/db";
import { getSchoolContext } from "@/app/lib/schoolContext";

const DEFAULT_SCHOOL_ID = "00000000-0000-0000-0000-000000000001";

async function hasScheduleTeacherColumn(): Promise<boolean> {
  try {
    await pool.query("SELECT teacher_id FROM class_schedules LIMIT 0");
    return true;
  } catch {
    return false;
  }
}

async function hasSubjectTeachersTable(): Promise<boolean> {
  try {
    await pool.query("SELECT 1 FROM subject_teachers LIMIT 0");
    return true;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settingId = req.nextUrl.searchParams.get("settingId");
  const schoolId = (await getSchoolContext(req))?.schoolId || DEFAULT_SCHOOL_ID;
  if (!settingId) {
    return NextResponse.json({ error: "Missing settingId" }, { status: 400 });
  }

  const [hasTeacherCol, hasSTTable] = await Promise.all([
    hasScheduleTeacherColumn(),
    hasSubjectTeachersTable(),
  ]);

  const validTeacherOverrideCondition = hasSTTable
    ? `cs.teacher_id IS NOT NULL AND (
         EXISTS (
           SELECT 1
           FROM subject_teachers st_valid
           WHERE st_valid.subject_id = cs.subject_id
             AND st_valid.user_id = cs.teacher_id
         )
         OR (
           sub.teacher_id = cs.teacher_id
           AND NOT EXISTS (
             SELECT 1
             FROM subject_teachers st_any
             WHERE st_any.subject_id = cs.subject_id
           )
         )
       )`
    : `cs.teacher_id IS NOT NULL AND sub.teacher_id = cs.teacher_id`;

  const teacherOverrideCols = hasTeacherCol
    ? `CASE WHEN ${validTeacherOverrideCondition} THEN cs.teacher_id ELSE NULL END as teacher_id,
       CASE WHEN ${validTeacherOverrideCondition} THEN u_cs.username ELSE NULL END as teacher_name,
       CASE WHEN ${validTeacherOverrideCondition} THEN u_cs.color ELSE NULL END as override_teacher_color,`
    : `NULL as teacher_id, NULL as teacher_name, NULL as override_teacher_color,`;

  const teacherNamesCols = hasSTTable
    ? `COALESCE(
         (SELECT array_agg(st_u.username ORDER BY st_u.username)
          FROM subject_teachers st
          JOIN users st_u ON st_u.id = st.user_id
          WHERE st.subject_id = cs.subject_id),
         CASE WHEN u_sub.username IS NOT NULL THEN ARRAY[u_sub.username] ELSE '{}' END
       ) as teacher_names,
       COALESCE(
         ${hasTeacherCol ? `CASE WHEN ${validTeacherOverrideCondition} THEN u_cs.color ELSE NULL END,` : ""}
         (SELECT st_u.color
          FROM subject_teachers st
          JOIN users st_u ON st_u.id = st.user_id
          WHERE st.subject_id = cs.subject_id AND st_u.color IS NOT NULL
          ORDER BY st_u.username
          LIMIT 1),
         u_sub.color
       ) as teacher_color,`
    : `CASE WHEN u_sub.username IS NOT NULL THEN ARRAY[u_sub.username] ELSE '{}' END as teacher_names,
       ${hasTeacherCol ? `COALESCE(CASE WHEN ${validTeacherOverrideCondition} THEN u_cs.color ELSE NULL END, u_sub.color)` : "u_sub.color"} as teacher_color,`;

  const overrideJoin = hasTeacherCol
    ? `LEFT JOIN users u_cs ON u_cs.id = cs.teacher_id`
    : "";

  const result = await pool.query(
    `SELECT cs.id, cs.classroom_id, c.name as classroom_name,
            c.name_thai as classroom_name_thai, c.name_rumi as classroom_name_rumi, c.name_jawi as classroom_name_jawi,
            cs.subject_id, sub.name as subject_name,
            ${teacherOverrideCols}
            ${teacherNamesCols}
            cs.day_of_week, cs.period_id, sp.period_no, sp.start_time, sp.end_time, sp.label
     FROM class_schedules cs
     JOIN classrooms c ON c.id = cs.classroom_id AND c.setting_id = cs.setting_id
     JOIN subjects sub ON sub.id = cs.subject_id AND sub.setting_id = cs.setting_id
     LEFT JOIN users u_sub ON u_sub.id = sub.teacher_id
     ${overrideJoin}
     JOIN schedule_periods sp ON sp.id = cs.period_id
     WHERE cs.setting_id = $1 AND (cs.school_id = $2 OR cs.school_id IS NULL)
     ORDER BY cs.day_of_week, sp.period_no`,
    [settingId, schoolId]
  );
  return NextResponse.json(result.rows);
}

export async function POST(req: NextRequest) {
  const permError = await requirePermission(req, "schedules.create");
  if (permError) return permError;

  const { setting_id, classroom_id, subject_id, day_of_week, period_id, teacher_id } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก")) ||
    (await assertRowsInSchool(req, "classrooms", [classroom_id], "Classroom not found")) ||
    (await assertRowsInSchool(req, "subjects", [subject_id], "Subject not found")) ||
    (await assertRowsInSchool(req, "schedule_periods", [period_id], "Period not found")) ||
    (await assertRowsInSchool(req, "users", [teacher_id], "Teacher not found"));
  if (refScopeError) return refScopeError;
  const schoolId = (await getSchoolContext(req))?.schoolId || DEFAULT_SCHOOL_ID;
  if (!setting_id || !classroom_id || !subject_id || day_of_week === undefined || day_of_week === null || !period_id) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const hasTeacherCol = await hasScheduleTeacherColumn();

  if (hasTeacherCol) {
    const result = await pool.query(
      `INSERT INTO class_schedules (setting_id, classroom_id, subject_id, day_of_week, period_id, teacher_id, school_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (classroom_id, day_of_week, period_id)
       DO UPDATE SET subject_id = EXCLUDED.subject_id, teacher_id = EXCLUDED.teacher_id, school_id = EXCLUDED.school_id
       RETURNING *`,
      [setting_id, classroom_id, subject_id, day_of_week, period_id, teacher_id || null, schoolId]
    );
    return NextResponse.json(result.rows[0], { status: 201 });
  }

  const result = await pool.query(
    `INSERT INTO class_schedules (setting_id, classroom_id, subject_id, day_of_week, period_id, school_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (classroom_id, day_of_week, period_id)
     DO UPDATE SET subject_id = EXCLUDED.subject_id, school_id = EXCLUDED.school_id
     RETURNING *`,
    [setting_id, classroom_id, subject_id, day_of_week, period_id, schoolId]
  );
  return NextResponse.json(result.rows[0], { status: 201 });
}
