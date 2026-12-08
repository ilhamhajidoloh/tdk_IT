import { NextRequest, NextResponse } from "next/server";
import { assertRowInSchool, assertRowsInSchool } from "@/app/lib/schoolScope";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { cascadeStudentIdReferences } from "@/app/lib/cascadeStudentId";

const DEFAULT_SCHOOL_ID = "00000000-0000-0000-0000-000000000001";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "students.edit");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "students", id, "Student not found");
  if (scopeError) return scopeError;
  const schoolContext = await getSchoolContext(req);
  const schoolId = schoolContext?.schoolId || DEFAULT_SCHOOL_ID;
  const { name, student_id, gender, classroom_id, setting_id, status, graduation_year, status_note, enrollment_date, graduation_date } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก")) ||
    (await assertRowsInSchool(req, "classrooms", [classroom_id], "Classroom not found"));
  if (refScopeError) return refScopeError;

  if (!name?.trim() || !student_id?.trim() || (classroom_id === undefined && !status) || (!setting_id && !status)) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const studentIdVal = student_id?.trim() || null;

  if (studentIdVal) {
    const checkExists = await pool.query("SELECT id FROM students WHERE student_id = $1 AND id != $2", [studentIdVal, id]);
    if (checkExists.rows.length > 0) {
      return NextResponse.json({ error: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" }, { status: 400 });
    }
  }

  const statusVal = status || 'active';
  const gradYearVal = graduation_year || null;
  const noteVal = status_note || null;
  const enrollDateVal = enrollment_date || null;
  const gradDateVal = graduation_date || null;
  const hasGender = gender !== undefined;
  const genderVal = gender === "male" || gender === "female" ? gender : null;

  const oldStudent = await pool.query("SELECT student_id, name, school_id, COALESCE(status, 'active') AS status FROM students WHERE id = $1", [id]);
  if (oldStudent.rows.length === 0) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }
  const oldStudentCode = oldStudent.rows[0].student_id;
  const oldStatus = oldStudent.rows[0].status;
  const targetSchoolId = oldStudent.rows[0].school_id || schoolId;

  // Enforce: only students in a graduating classroom of a final term can be marked as graduated
  if (statusVal === "graduated" && oldStatus !== "graduated") {
    if (!setting_id) {
      return NextResponse.json(
        { error: "สามารถเปลี่ยนสถานะเป็น 'จบการศึกษา' ได้เฉพาะนักเรียนที่อยู่ในชั้นเรียนสุดท้ายของเทอมสุดท้ายเท่านั้น" },
        { status: 400 }
      );
    }
    const eligibleRes = await pool.query(
      `SELECT 1
       FROM system_settings ss
       JOIN classrooms c ON c.setting_id = ss.id
       LEFT JOIN classroom_students cs ON cs.classroom_id = c.id AND cs.setting_id = ss.id AND cs.student_id = $2
       WHERE ss.id = $1
         AND ss.is_final_term = true
         AND c.is_graduating = true
         AND (c.id = $3::uuid OR cs.student_id IS NOT NULL)
       LIMIT 1`,
      [setting_id, id, classroom_id || null]
    );
    if (eligibleRes.rows.length === 0) {
      return NextResponse.json(
        { error: "สามารถเปลี่ยนสถานะเป็น 'จบการศึกษา' ได้เฉพาะนักเรียนที่อยู่ในชั้นเรียนสุดท้ายของเทอมสุดท้ายเท่านั้น" },
        { status: 400 }
      );
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE students
       SET name = $1, student_id = $2, status = $4, graduation_year = $5, status_updated_at = NOW(), status_note = $6, enrollment_date = $7, graduation_date = $8,
           gender = CASE WHEN $9::boolean THEN $10 ELSE gender END
       WHERE id = $3 RETURNING *`,
      [name.trim(), studentIdVal, id, statusVal, gradYearVal, noteVal, enrollDateVal, gradDateVal, hasGender, genderVal]
    );
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    if (oldStudentCode) {
      await client.query(
        `UPDATE users
         SET student_id = $1, status = $2, username = CASE WHEN username = $3 THEN $1 ELSE username END
         WHERE student_id = $3 AND (school_id = $4 OR school_id IS NULL)`,
        [studentIdVal, statusVal, oldStudentCode, targetSchoolId]
      );

      if (studentIdVal && oldStudentCode !== studentIdVal) {
        await cascadeStudentIdReferences(client, oldStudentCode, studentIdVal, targetSchoolId);
      }
    }

    // classroom_id is scoped to this specific term (setting_id) only
    if (setting_id) {
      if (classroom_id && statusVal === 'active') {
        await client.query(
          `INSERT INTO classroom_students (student_id, classroom_id, setting_id, school_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (student_id, setting_id)
           DO UPDATE SET classroom_id = excluded.classroom_id, school_id = excluded.school_id`,
          [id, classroom_id, setting_id, targetSchoolId]
        );
      } else {
        await client.query("DELETE FROM classroom_students WHERE student_id = $1 AND setting_id = $2", [id, setting_id]);
      }
    }

    await client.query("COMMIT");
    return NextResponse.json({ ...result.rows[0], classroom_id: classroom_id || null });
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    const pgError = error as { code?: string; message?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json({ error: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" }, { status: 400 });
    }
    console.error("Error updating student:", error);
    return NextResponse.json({ error: pgError?.message || "Failed to update student" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "students.delete");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "students", id, "Student not found");
  if (scopeError) return scopeError;

  const studentRow = await pool.query("SELECT student_id FROM students WHERE id = $1", [id]);
  if (studentRow.rows.length === 0) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }
  const studentCode = studentRow.rows[0].student_id;

  if (studentCode) {
    // ป้องกันการลบถาวรหากมีประวัติเกรด การประเมิน หรือการเช็คชื่อในระบบแล้ว
    const historyCheck = await pool.query(
      `SELECT 1 FROM grades WHERE student_id = $1
       UNION
       SELECT 1 FROM evaluation_records WHERE student_id = $1
       UNION
       SELECT 1 FROM attendance_records WHERE student_id = $1
       UNION
       SELECT 1 FROM attendance_yearly_summaries WHERE student_id = $1
       LIMIT 1`,
      [studentCode]
    );
    if (historyCheck.rows.length > 0) {
      return NextResponse.json(
        { error: "นักเรียนคนนี้มีประวัติผลการเรียน/การประเมิน/การเช็คชื่อในระบบแล้ว ไม่สามารถลบถาวรได้ โปรดเปลี่ยนสถานะเป็น 'จบการศึกษา' หรือ 'ลาออก' แทน" },
        { status: 400 }
      );
    }

    // ลบบัญชีผู้ใช้ที่ผูกกับนักเรียนคนนี้
    const userRow = await pool.query("SELECT id FROM users WHERE student_id = $1", [studentCode]);
    for (const u of userRow.rows) {
      await pool.query("DELETE FROM users WHERE id = $1", [u.id]);
    }
  }

  await pool.query("DELETE FROM students WHERE id = $1", [id]);
  return NextResponse.json({ success: true });
}
