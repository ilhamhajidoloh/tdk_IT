import { NextRequest, NextResponse } from "next/server";
import { assertRowsInSchool } from "@/app/lib/schoolScope";
import pool from "@/app/lib/db";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { verifyAdmin } from "@/app/lib/verifyAdmin";
import { verifyUser } from "@/app/lib/verifyUser";

export async function GET(req: NextRequest) {
  const context = await getSchoolContext(req);
  const user = await verifyUser(req);
  let schoolId = context?.schoolId;

  const requestedSchoolId = req.nextUrl.searchParams.get("schoolId") || req.nextUrl.searchParams.get("school_id");

  if (context?.isSuperAdmin) {
    schoolId = requestedSchoolId || schoolId;
  } else if (requestedSchoolId && requestedSchoolId !== schoolId) {
    // Non-super admin cannot request data from other schools
    return NextResponse.json({ error: "Forbidden: Cannot access other school's data" }, { status: 403 });
  }

  if (!schoolId) {
    schoolId = "00000000-0000-0000-0000-000000000001";
  }

  const classroomId = req.nextUrl.searchParams.get("classroomId");
  const settingIdParam = req.nextUrl.searchParams.get("settingId");
  const statusParam = req.nextUrl.searchParams.get("status"); // active | graduated | resigned | all

  let statusClause = "";
  const params: any[] = [schoolId];

  if (context?.role === "student") {
    const studentCode = user?.student_id;
    if (!studentCode) return NextResponse.json([], { status: 200 });
    params.push(studentCode);
    statusClause = `AND s.student_id = $${params.length}`;
  }

  if (statusParam && statusParam !== "all") {
    params.push(statusParam);
    statusClause += ` AND COALESCE(s.status, 'active') = $${params.length}`;
  }

  let result;
  if (classroomId) {
    const classParamIdx = params.length + 1;
    params.push(classroomId);
    result = await pool.query(
      `SELECT s.id, s.name, s.student_id, s.gender, COALESCE(s.status, 'active') AS status, s.graduation_year, s.status_updated_at, s.status_note, s.enrollment_date, s.graduation_date, cs.classroom_id, cs.student_number
       FROM students s
       JOIN classroom_students cs ON cs.student_id = s.id
       WHERE (s.school_id = $1 OR s.school_id IS NULL) AND cs.classroom_id = $${classParamIdx} ${statusClause}
       ORDER BY cs.student_number ASC NULLS LAST, s.name ASC`,
      params
    );
  } else {
    // Resolve target setting ID cleanly in JS (ignore invalid values like "undefined" or "null")
    let targetSettingId: string | null =
      settingIdParam && /^\d+$/.test(settingIdParam.trim()) ? settingIdParam.trim() : null;
    if (!targetSettingId) {
      try {
        const activeRes = await pool.query(
          `SELECT id FROM system_settings WHERE (school_id = $1 OR school_id IS NULL) AND is_active = true ORDER BY id DESC LIMIT 1`,
          [schoolId]
        );
        if (activeRes.rows.length > 0) {
          targetSettingId = activeRes.rows[0].id.toString();
        } else {
          const dateRes = await pool.query(
            `SELECT id FROM system_settings WHERE (school_id = $1 OR school_id IS NULL) AND CURRENT_DATE BETWEEN start_date AND end_date ORDER BY id DESC LIMIT 1`,
            [schoolId]
          );
          if (dateRes.rows.length > 0) {
            targetSettingId = dateRes.rows[0].id.toString();
          }
        }
      } catch (e) {
        console.error("Error fetching active setting ID:", e);
      }
    }

    const settingParamIdx = params.length + 1;
    params.push(targetSettingId || null);

    result = await pool.query(
      `SELECT s.id, s.name, s.student_id, s.gender, COALESCE(s.status, 'active') AS status, s.graduation_year, s.status_updated_at, s.status_note, s.enrollment_date, s.graduation_date, cs.classroom_id, cs.student_number
       FROM students s
       LEFT JOIN classroom_students cs ON cs.student_id = s.id
         AND cs.setting_id = $${settingParamIdx}::bigint
       WHERE (s.school_id = $1 OR s.school_id IS NULL) ${statusClause}
       ORDER BY cs.student_number ASC NULLS LAST, s.name ASC`,
      params
    );
  }
  return NextResponse.json(result.rows);
}

export async function POST(req: NextRequest) {
  const permError = await requirePermission(req, "students.create");
  if (permError) return permError;

  const context = await getSchoolContext(req);
  let schoolId = context?.schoolId;
  if (!schoolId) schoolId = "00000000-0000-0000-0000-000000000001";

  const { name, student_id, gender, classroom_id, setting_id } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก")) ||
    (await assertRowsInSchool(req, "classrooms", [classroom_id], "Classroom not found"));
  if (refScopeError) return refScopeError;

  if (!name?.trim() || !student_id?.trim()) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const studentIdVal = student_id?.trim() || null;
  const genderVal = gender === "male" || gender === "female" ? gender : null;

  if (studentIdVal) {
    const checkExists = await pool.query(
      "SELECT id FROM students WHERE student_id = $1 AND (school_id = $2 OR school_id IS NULL)",
      [studentIdVal, schoolId]
    );
    if (checkExists.rows.length > 0) {
      return NextResponse.json({ error: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" }, { status: 400 });
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const studentRes = await client.query(
      "INSERT INTO students (name, student_id, school_id, gender) VALUES ($1, $2, $3, $4) RETURNING id, name, student_id, gender",
      [name.trim(), studentIdVal, schoolId, genderVal]
    );
    const newStudent = studentRes.rows[0];

    if (classroom_id) {
      let targetSettingId = setting_id;
      if (!targetSettingId) {
        const settingRes = await client.query(
          "SELECT id FROM system_settings WHERE (school_id = $1 OR school_id IS NULL) AND is_active = true ORDER BY id DESC LIMIT 1",
          [schoolId]
        );
        if (settingRes.rows.length > 0) {
          targetSettingId = settingRes.rows[0].id;
        }
      }

      await client.query(
        "INSERT INTO classroom_students (student_id, classroom_id, setting_id, school_id) VALUES ($1, $2, $3, $4)",
        [newStudent.id, classroom_id, targetSettingId || null, schoolId]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json(newStudent, { status: 201 });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Error creating student:", error);
    return NextResponse.json({ error: error.message || "Failed to create student" }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(req: NextRequest) {
  if (!(await verifyAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const context = await getSchoolContext(req);
  let schoolId = context?.schoolId || "00000000-0000-0000-0000-000000000001";

  const { id, classroom_id, student_number, setting_id } = await req.json();
  const refScopeError =
    (await assertRowsInSchool(req, "students", [id], "Student not found")) ||
    (await assertRowsInSchool(req, "system_settings", [setting_id], "ไม่พบข้อมูลภาคเรียนที่เลือก")) ||
    (await assertRowsInSchool(req, "classrooms", [classroom_id], "Classroom not found"));
  if (refScopeError) return refScopeError;

  if (!id) {
    return NextResponse.json({ error: "Student ID is required" }, { status: 400 });
  }

  try {
    let targetSettingId = setting_id;
    if (!targetSettingId) {
      const settingRes = await pool.query(
        "SELECT id FROM system_settings WHERE (school_id = $1 OR school_id IS NULL) AND is_active = true ORDER BY id DESC LIMIT 1",
        [schoolId]
      );
      if (settingRes.rows.length > 0) {
        targetSettingId = settingRes.rows[0].id;
      }
    }

    if (classroom_id && targetSettingId) {
      await pool.query(
        `INSERT INTO classroom_students (student_id, classroom_id, setting_id, student_number, school_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (student_id, setting_id)
         DO UPDATE SET classroom_id = EXCLUDED.classroom_id, student_number = EXCLUDED.student_number, school_id = EXCLUDED.school_id`,
        [id, classroom_id, targetSettingId, student_number || null, schoolId]
      );
    } else if (targetSettingId) {
      // Editing or randomising a number does not resend classroom_id. Update the
      // existing enrollment for the selected term instead of only changing UI state.
      const result = await pool.query(
        `UPDATE classroom_students
         SET student_number = $1, school_id = $2
         WHERE student_id = $3 AND setting_id = $4 AND (school_id = $2 OR school_id IS NULL)
         RETURNING id`,
        [student_number === "" || student_number === undefined ? null : student_number, schoolId, id, targetSettingId]
      );
      if (result.rows.length === 0) {
        return NextResponse.json({ error: "Student is not assigned to a classroom for this term" }, { status: 400 });
      }
    }

    return NextResponse.json({ message: "Student classroom updated successfully" });
  } catch (error: any) {
    console.error("Error updating student classroom:", error);
    return NextResponse.json({ error: error.message || "Failed to update student classroom" }, { status: 500 });
  }
}
