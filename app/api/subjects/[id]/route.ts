import { NextRequest, NextResponse } from "next/server";
import { assertRowInSchool, assertRowsInSchool } from "@/app/lib/schoolScope";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { getSchoolContext } from "@/app/lib/schoolContext";

async function hasSubjectTeachersTable(): Promise<boolean> {
  try {
    await pool.query("SELECT 1 FROM subject_teachers LIMIT 0");
    return true;
  } catch {
    return false;
  }
}

async function hasScheduleTeacherColumn(): Promise<boolean> {
  try {
    await pool.query("SELECT teacher_id FROM class_schedules LIMIT 0");
    return true;
  } catch {
    return false;
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const permError = await requirePermission(req, "subjects.edit");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "subjects", id, "Subject not found");
  if (scopeError) return scopeError;
  const { name, teacher_ids, classroom_ids, score_disabled_classroom_ids, setting_id, midterm_max_score, final_max_score, subject_type, credit_hours } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก")) ||
    (await assertRowsInSchool(req, "classrooms", Array.isArray(classroom_ids) ? classroom_ids : [], "Classroom not found")) ||
    (await assertRowsInSchool(req, "users", Array.isArray(teacher_ids) ? teacher_ids : [], "Teacher not found"));
  if (refScopeError) return refScopeError;
  const schoolId = (await getSchoolContext(req))?.schoolId || "00000000-0000-0000-0000-000000000001";

  if (!name?.trim()) {
    return NextResponse.json({ error: "Missing name" }, { status: 400 });
  }

  const cleanedTeacherIds = Array.isArray(teacher_ids)
    ? Array.from(new Set(
        teacher_ids
          .filter((teacherId): teacherId is string => typeof teacherId === "string" && teacherId.trim().length > 0)
          .map((teacherId) => teacherId.trim())
      ))
    : [];
  const primaryTeacherId = cleanedTeacherIds.length > 0 ? cleanedTeacherIds[0] : null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const result = await client.query(
      "UPDATE subjects SET name = $1, teacher_id = $2, setting_id = $3, midterm_max_score = $4, final_max_score = $5, subject_type = $6, credit_hours = $7 WHERE id = $8 RETURNING *",
      [name.trim(), primaryTeacherId || null, setting_id || null, midterm_max_score ?? null, final_max_score ?? null, subject_type === "activity" ? "activity" : "main", credit_hours ?? 1, id]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    await client.query("DELETE FROM subject_classrooms WHERE subject_id = $1", [id]);
    if (Array.isArray(classroom_ids) && classroom_ids.length > 0) {
      const disabledClassroomIds = new Set(
        Array.isArray(score_disabled_classroom_ids) ? score_disabled_classroom_ids.map(String) : []
      );
      const values = classroom_ids.map((_: string, i: number) => `($1, $${i + 2}, $${classroom_ids.length + 2}, $${classroom_ids.length + 3 + i})`).join(", ");
      await client.query(
        `INSERT INTO subject_classrooms (subject_id, classroom_id, school_id, score_enabled) VALUES ${values}`,
        [id, ...classroom_ids, schoolId, ...classroom_ids.map((classroomId: string) => !disabledClassroomIds.has(String(classroomId)))]
      );
    }

    const multiTeacherReady = await hasSubjectTeachersTable();
    if (multiTeacherReady) {
      await client.query("DELETE FROM subject_teachers WHERE subject_id = $1", [id]);
      if (cleanedTeacherIds.length > 0) {
        const subjectSchoolId = result.rows[0].school_id || null;
        const values = cleanedTeacherIds.map((_: string, i: number) => `($1, $${i + 3}, $2)`).join(", ");
        await client.query(
          `INSERT INTO subject_teachers (subject_id, user_id, school_id) VALUES ${values} ON CONFLICT DO NOTHING`,
          [id, subjectSchoolId, ...cleanedTeacherIds]
        );
      }
    }

    const scheduleTeacherReady = await hasScheduleTeacherColumn();
    if (scheduleTeacherReady) {
      if (cleanedTeacherIds.length === 1) {
        await client.query(
          `UPDATE class_schedules
           SET teacher_id = $2
           WHERE subject_id = $1
             AND (teacher_id IS NULL OR teacher_id::text <> ALL($3::text[]))`,
          [id, cleanedTeacherIds[0], cleanedTeacherIds]
        );
      } else if (cleanedTeacherIds.length > 1) {
        await client.query(
          `UPDATE class_schedules
           SET teacher_id = NULL
           WHERE subject_id = $1
             AND teacher_id IS NOT NULL
             AND NOT (teacher_id::text = ANY($2::text[]))`,
          [id, cleanedTeacherIds]
        );
      } else {
        await client.query(
          "UPDATE class_schedules SET teacher_id = NULL WHERE subject_id = $1 AND teacher_id IS NOT NULL",
          [id]
        );
      }
    }

    await client.query("COMMIT");
    return NextResponse.json({ ...result.rows[0], classroom_ids: classroom_ids || [], score_disabled_classroom_ids: score_disabled_classroom_ids || [], teacher_ids: cleanedTeacherIds });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("PUT /api/subjects/[id] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const permError = await requirePermission(req, "subjects.delete");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "subjects", id, "Subject not found");
  if (scopeError) return scopeError;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const hasSTTable = await hasSubjectTeachersTable();
    if (hasSTTable) await client.query("DELETE FROM subject_teachers WHERE subject_id = $1", [id]);
    await client.query("DELETE FROM subject_classrooms WHERE subject_id = $1", [id]);
    await client.query("DELETE FROM class_schedules WHERE subject_id = $1", [id]);
    const result = await client.query("DELETE FROM subjects WHERE id = $1 RETURNING *", [id]);

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const subjectName = result.rows[0].name;
    const subjectSchoolId = result.rows[0].school_id;
    if (subjectSchoolId) {
      await client.query("DELETE FROM grades WHERE subject = $1 AND school_id = $2", [subjectName, subjectSchoolId]);
      await client.query(
        "UPDATE users SET subjects = array_remove(subjects, $1::text) WHERE $1::text = ANY(subjects) AND school_id = $2",
        [subjectName, subjectSchoolId]
      );
    } else {
      await client.query("DELETE FROM grades WHERE subject = $1", [subjectName]);
      await client.query(
        "UPDATE users SET subjects = array_remove(subjects, $1::text) WHERE $1::text = ANY(subjects)",
        [subjectName]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json({ message: "Deleted successfully" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    client.release();
  }
}
