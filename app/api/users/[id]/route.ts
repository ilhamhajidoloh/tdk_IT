import { NextRequest, NextResponse } from "next/server";
import { assertRowInSchool } from "@/app/lib/schoolScope";
import pool from "@/app/lib/db";
import { rejectProtectedUser } from "@/app/lib/protectedUsers";
import bcrypt from "bcrypt";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { cascadeStudentIdReferences } from "@/app/lib/cascadeStudentId";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "users.edit");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "users", id, "User not found");
  if (scopeError) return scopeError;
  const protectedError = await rejectProtectedUser(req, id, { allowSelf: true });
  if (protectedError) return protectedError;
  const {
    username,
    password,
    role,
    student_id,
    homeroom_classroom_id,
    subjects,
    email,
    is_clerical,
    status,
    resignation_reason,
    replacement_teacher_id,
    color,
  } = await req.json();
  const finalEmail = email?.trim() || null;

  if (!username?.trim() || !role) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // ดึงข้อมูลผู้ใช้งานเดิมก่อน
  const oldUserRow = await pool.query(
    "SELECT student_id, role, color, school_id, COALESCE(status, 'active') AS status FROM users WHERE id = $1",
    [id]
  );
  if (oldUserRow.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  const oldRole = oldUserRow.rows[0].role;
  if ((oldRole === "admin" || oldRole === "super_admin") && role !== oldRole) {
    return NextResponse.json({ error: "ไม่สามารถเปลี่ยนบทบาทของบัญชีแอดมินได้" }, { status: 400 });
  }
  const oldStudentId = oldUserRow.rows[0].student_id;
  const userSchoolId = oldUserRow.rows[0].school_id || null;
  const trimmedStudentId = typeof student_id === "string" && student_id.trim() ? student_id.trim() : null;
  // Ordinary profile edits must not accidentally reactivate a resigned teacher.
  const statusVal = status || oldUserRow.rows[0].status || 'active';
  const colorVal = color !== undefined ? (typeof color === "string" ? (color.trim() || null) : null) : oldUserRow.rows[0].color;

  if (role === "admin" && oldRole !== "admin") {
    return NextResponse.json(
      { error: "ไม่สามารถตั้งค่าบทบาทเป็นแอดมินผ่านทางหน้าแอดมินได้ ต้องตั้งค่าผ่านฐานข้อมูลโดยตรงเท่านั้น" },
      { status: 400 }
    );
  }

  // ตรวจสอบรหัสนักเรียนซ้ำก่อนเริ่มแก้ไขหากมีการเปลี่ยนรหัส
  if (role === "student" && trimmedStudentId && oldStudentId !== trimmedStudentId) {
    const duplicateStudent = await pool.query(
      "SELECT id FROM students WHERE student_id = $1 AND ($2::text IS NULL OR student_id != $2)",
      [trimmedStudentId, oldStudentId || null]
    );
    if (duplicateStudent.rows.length > 0) {
      return NextResponse.json({ error: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" }, { status: 400 });
    }
  }

  // หากเป็นครูและปรับสถานะเป็น resigned (พ้นสภาพ)
  if (statusVal === 'resigned' && oldRole === 'teacher' && replacement_teacher_id) {
    await pool.query("UPDATE subjects SET teacher_id = $1 WHERE teacher_id = $2", [replacement_teacher_id, id]);
    // โอนห้องประจำชั้นให้ครูแทน เฉพาะเทอมที่ครูแทนยังไม่ได้ประจำชั้นห้องอื่น
    await pool.query(
      `INSERT INTO classroom_homeroom_teachers (classroom_id, teacher_id, setting_id)
       SELECT cht.classroom_id, $1, cht.setting_id
         FROM classroom_homeroom_teachers cht
        WHERE cht.teacher_id = $2
          AND NOT EXISTS (
            SELECT 1 FROM classroom_homeroom_teachers x
             WHERE x.teacher_id = $1 AND x.setting_id = cht.setting_id
          )
       ON CONFLICT DO NOTHING`,
      [replacement_teacher_id, id]
    );
    await pool.query("DELETE FROM classroom_homeroom_teachers WHERE teacher_id = $1", [id]);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    let result;
    if (password?.trim()) {
      const hashedPassword = await bcrypt.hash(password.trim(), 10);
      result = await client.query(
        `UPDATE users SET username = $1, password = $2, role = $3, student_id = $4, homeroom_classroom_id = $5, subjects = $6, email = $7, is_clerical = $8, status = $10::varchar, resigned_at = CASE WHEN $10::varchar = 'resigned' THEN NOW() ELSE resigned_at END, resignation_reason = $11, color = $12
         WHERE id = $9
         RETURNING id, username, email, role, student_id, homeroom_classroom_id, subjects, is_clerical, status, resigned_at, resignation_reason, color`,
        [username.trim(), hashedPassword, role, trimmedStudentId, homeroom_classroom_id ?? null, subjects ?? null, finalEmail, is_clerical ?? false, id, statusVal, resignation_reason ?? null, colorVal]
      );
    } else {
      result = await client.query(
        `UPDATE users SET username = $1, role = $2, student_id = $3, homeroom_classroom_id = $4, subjects = $5, email = $6, is_clerical = $7, status = $9::varchar, resigned_at = CASE WHEN $9::varchar = 'resigned' THEN NOW() ELSE resigned_at END, resignation_reason = $10, color = $11
         WHERE id = $8
         RETURNING id, username, email, role, student_id, homeroom_classroom_id, subjects, is_clerical, status, resigned_at, resignation_reason, color`,
        [username.trim(), role, trimmedStudentId, homeroom_classroom_id ?? null, subjects ?? null, finalEmail, is_clerical ?? false, id, statusVal, resignation_reason ?? null, colorVal]
      );
    }

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // ซิงค์ตาราง students และอัปเดตประวัติการเรียน/ประเมิน/เช็คชื่อตามหากเปลี่ยน student_id
    if (role === "student" && trimmedStudentId) {
      if (oldStudentId && oldStudentId !== trimmedStudentId) {
        await client.query(
          "UPDATE students SET student_id = $1 WHERE student_id = $2 AND ($3::uuid IS NULL OR school_id = $3 OR school_id IS NULL)",
          [trimmedStudentId, oldStudentId, userSchoolId]
        );
        await cascadeStudentIdReferences(client, oldStudentId, trimmedStudentId, userSchoolId);
      } else {
        const checkRes = await client.query(
          "SELECT id FROM students WHERE student_id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)",
          [trimmedStudentId, userSchoolId]
        );
        if (checkRes.rows.length === 0) {
          const targetSchoolId = userSchoolId || "00000000-0000-0000-0000-000000000001";
          await client.query(
            "INSERT INTO students (name, student_id, school_id) VALUES ($1, $2, $3)",
            [username.trim(), trimmedStudentId, targetSchoolId]
          );
        }
      }
    } else if (role !== "student" && oldStudentId) {
      await client.query(
        "DELETE FROM students WHERE student_id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)",
        [oldStudentId, userSchoolId]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json(result.rows[0]);
  } catch (err: unknown) {
    await client.query("ROLLBACK");
    const pgError = err as { code?: string; detail?: string; constraint?: string };
    if (pgError?.code === "23505") {
      const detail = String(pgError.detail || pgError.constraint || "");
      if (detail.includes("student_id")) {
        return NextResponse.json({ error: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" }, { status: 400 });
      }
      if (detail.includes("username")) {
        return NextResponse.json({ error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว" }, { status: 400 });
      }
      return NextResponse.json({ error: "อีเมลนี้ถูกใช้งานแล้ว" }, { status: 400 });
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "users.delete");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "users", id, "User not found");
  if (scopeError) return scopeError;
  const protectedError = await rejectProtectedUser(req, id);
  if (protectedError) return protectedError;

  // ดึง role และ student_id ก่อนลบ
  const userRow = await pool.query("SELECT role, student_id FROM users WHERE id = $1", [id]);
  if (userRow.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  const { role, student_id: studentCode } = userRow.rows[0];

  // ตรวจสอบประวัติของนักเรียนก่อนลบ
  if (role === "student" && studentCode) {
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
        { error: "ผู้ใช้นักเรียนคนนี้มีประวัติผลการเรียน/การประเมิน/การเช็คชื่อในระบบแล้ว ไม่สามารถลบถาวรได้ โปรดเปลี่ยนสถานะเป็น 'จบการศึกษา' หรือ 'ลาออก' แทน" },
        { status: 400 }
      );
    }
  }

  // ตรวจสอบประวัติของครูก่อนลบ
  if (role === "teacher") {
    const historyCheck = await pool.query(
      `SELECT 1 FROM attendance_records WHERE recorded_by = $1::uuid
       UNION
       SELECT 1 FROM attendance_yearly_summaries WHERE recorded_by = $1::text
       LIMIT 1`,
      [id]
    );
    if (historyCheck.rows.length > 0) {
      return NextResponse.json(
        { error: "ผู้ใช้ครูท่านนี้มีประวัติการประเมินหรือเช็คชื่อในระบบแล้ว ไม่สามารถลบถาวรได้ โปรดเปลี่ยนสถานะเป็น 'พ้นสภาพ/ลาออก' แทน" },
        { status: 400 }
      );
    }
  }

  // ลบ student ถ้าผู้ใช้เป็น student
  if (role === "student" && studentCode) {
    try {
      await pool.query("DELETE FROM students WHERE student_id = $1", [studentCode]);
    } catch (err) {
      console.error("Error auto-deleting student when user is deleted:", err);
    }
  }

  // ยกเลิกการผูกวิชาที่ผู้ใช้นี้สอน ถ้าผู้ใช้เป็น teacher
  if (role === "teacher") {
    try {
      await pool.query("UPDATE subjects SET teacher_id = NULL WHERE teacher_id = $1", [id]);
    } catch (err) {
      console.error("Error unlinking subjects when teacher user is deleted:", err);
    }
  }

  await pool.query("DELETE FROM users WHERE id = $1", [id]);
  return NextResponse.json({ success: true });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const permError = await requirePermission(req, "users.edit");
  if (permError) return permError;

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "users", id, "User not found");
  if (scopeError) return scopeError;
  const protectedError = await rejectProtectedUser(req, id, { allowSelf: true });
  if (protectedError) return protectedError;
  const { color } = await req.json();

  const finalColor = typeof color === "string" && color.trim() ? color.trim() : null;
  const result = await pool.query(
    "UPDATE users SET color = $1 WHERE id = $2 RETURNING id, username, role, color",
    [finalColor, id]
  );
  if (result.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json(result.rows[0]);
}
