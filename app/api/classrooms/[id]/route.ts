import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { assertRowInSchool } from "@/app/lib/schoolScope";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "classrooms.edit");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "classrooms", id, "Classroom not found");
  if (scopeError) return scopeError;
  const { name, name_thai, name_rumi, name_jawi, is_graduating } = await req.json();
  if (!name?.trim()) {
    return NextResponse.json({ error: "Missing name" }, { status: 400 });
  }

  const isGraduatingParam = is_graduating !== undefined ? Boolean(is_graduating) : null;

  if (isGraduatingParam === true) {
    // Only one classroom per term per school can be the graduating classroom.
    const currentRes = await pool.query(
      "SELECT setting_id, school_id FROM classrooms WHERE id = $1",
      [id]
    );
    const current = currentRes.rows[0];
    if (current?.setting_id) {
      await pool.query(
        "UPDATE classrooms SET is_graduating = false WHERE setting_id = $1 AND id <> $2 AND ($3::uuid IS NULL OR school_id = $3 OR school_id IS NULL)",
        [current.setting_id, id, current.school_id || null]
      );
    }
  }

  const result = await pool.query(
    "UPDATE classrooms SET name = $1, name_thai = $2, name_rumi = $3, name_jawi = $4, is_graduating = COALESCE($5, is_graduating) WHERE id = $6 RETURNING *",
    [name.trim(), name_thai || null, name_rumi || null, name_jawi || null, isGraduatingParam, id]
  );
  if (result.rows.length === 0) {
    return NextResponse.json({ error: "Classroom not found" }, { status: 404 });
  }
  return NextResponse.json(result.rows[0]);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "classrooms.delete");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "classrooms", id, "Classroom not found");
  if (scopeError) return scopeError;

  const studentCheck = await pool.query("SELECT 1 FROM classroom_students WHERE classroom_id = $1 LIMIT 1", [id]);
  if (studentCheck.rows.length > 0) {
    return NextResponse.json({ error: "ไม่สามารถลบห้องเรียนที่มีนักเรียนอยู่ได้ กรุณาย้ายนักเรียนออกก่อน" }, { status: 400 });
  }

  const teacherCheck = await pool.query("SELECT 1 FROM classroom_homeroom_teachers WHERE classroom_id = $1 LIMIT 1", [id]);
  if (teacherCheck.rows.length > 0) {
    return NextResponse.json({ error: "ไม่สามารถลบห้องเรียนที่มีครูประจำชั้นอยู่ได้ กรุณายกเลิกครูประจำชั้นก่อน" }, { status: 400 });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM subject_classrooms WHERE classroom_id = $1", [id]);
    await client.query("DELETE FROM class_schedules WHERE classroom_id = $1", [id]);
    const result = await client.query("DELETE FROM classrooms WHERE id = $1 RETURNING *", [id]);

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Classroom not found" }, { status: 404 });
    }

    await client.query("COMMIT");
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    client.release();
  }
}
