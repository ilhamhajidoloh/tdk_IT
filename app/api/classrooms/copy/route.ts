import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { assertRowsInSchool, assertSettingInSchool } from "@/app/lib/schoolScope";

const DEFAULT_SCHOOL_ID = "00000000-0000-0000-0000-000000000001";

export async function POST(req: NextRequest) {
  const permError = await requirePermission(req, "classrooms.create");
  if (permError) return permError;

  const { target_setting_id, classrooms } = await req.json();
  const schoolId = (await getSchoolContext(req))?.schoolId || DEFAULT_SCHOOL_ID;

  if (!target_setting_id || !Array.isArray(classrooms) || classrooms.length === 0) {
    return NextResponse.json({ error: "Missing required fields or empty classrooms" }, { status: 400 });
  }

  const settingScopeError = await assertSettingInSchool(req, target_setting_id);
  if (settingScopeError) return settingScopeError;
  const sourceScopeError = await assertRowsInSchool(
    req,
    "classrooms",
    classrooms.map((c: { old_classroom_id?: unknown }) => c.old_classroom_id).filter(Boolean),
    "Classroom not found"
  );
  if (sourceScopeError) return sourceScopeError;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const c of classrooms) {
      if (!c.new_name?.trim() || !c.old_classroom_id) continue;

      // Look up source classroom's multilingual names and graduating flag as fallback
      const srcRes = await client.query(
        "SELECT name_thai, name_rumi, name_jawi, is_graduating FROM classrooms WHERE id = $1",
        [c.old_classroom_id]
      );
      const src = srcRes.rows[0];
      const nameThai = c.name_thai !== undefined ? (c.name_thai?.trim() || null) : (src?.name_thai ?? null);
      const nameRumi = c.name_rumi !== undefined ? (c.name_rumi?.trim() || null) : (src?.name_rumi ?? null);
      const nameJawi = c.name_jawi !== undefined ? (c.name_jawi?.trim() || null) : (src?.name_jawi ?? null);
      const isGraduating = c.is_graduating !== undefined ? Boolean(c.is_graduating) : Boolean(src?.is_graduating);

      if (isGraduating) {
        // Only one classroom per term per school can be the graduating classroom.
        await client.query(
          "UPDATE classrooms SET is_graduating = false WHERE setting_id = $1 AND (school_id = $2 OR school_id IS NULL)",
          [target_setting_id, schoolId]
        );
      }

      // Create new classroom with copied multilingual names and graduating flag
      const insertResult = await client.query(
        "INSERT INTO classrooms (name, name_thai, name_rumi, name_jawi, setting_id, school_id, is_graduating) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
        [c.new_name.trim(), nameThai, nameRumi, nameJawi, target_setting_id, schoolId, isGraduating]
      );
      const newClassroomId = insertResult.rows[0].id;

      // Enroll students into the new term's classroom, without touching their
      // enrollment in the old term's classroom (classroom_students is per-setting).
      if (c.move_students) {
        const roster = await client.query(
          `SELECT DISTINCT s.id as student_id, COALESCE(cs.student_number, s.student_number) as student_number
           FROM students s
           LEFT JOIN classroom_students cs ON cs.student_id = s.id AND cs.classroom_id = $1
           WHERE (cs.classroom_id = $1 OR s.classroom_id = $1)
             AND COALESCE(s.status, 'active') = 'active'`,
          [c.old_classroom_id]
        );
        for (const r of roster.rows) {
          await client.query(
            `INSERT INTO classroom_students (student_id, classroom_id, setting_id, student_number, school_id)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (student_id, setting_id)
             DO UPDATE SET classroom_id = excluded.classroom_id, student_number = excluded.student_number, school_id = excluded.school_id`,
            [r.student_id, newClassroomId, target_setting_id, r.student_number, schoolId]
          );
        }
      }
    }

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error copying classrooms:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    client.release();
  }
}
