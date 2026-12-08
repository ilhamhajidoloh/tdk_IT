import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { requirePermission } from "@/app/lib/permissions/middleware";
import { getSchoolContext } from "@/app/lib/schoolContext";

export async function POST(req: NextRequest) {
  const permError = await requirePermission(req, "students.promote");
  if (permError) return permError;

  const client = await pool.connect();
  try {
    const context = await getSchoolContext(req);
    const schoolId = context?.schoolId || null;

    const {
      current_setting_id,
      graduation_date,
      graduation_year,
      graduating_classroom_id,
      graduating_classroom_ids,
      student_ids,
    } = await req.json();

    if (!current_setting_id || !graduation_date) {
      return NextResponse.json(
        { error: "กรุณาระบุปีการศึกษาปัจจุบันและวันที่จบการศึกษา" },
        { status: 400 }
      );
    }

    // 1. Validate setting and ensure it is marked as the final term of the academic year
    const settingRes = await client.query(
      `SELECT id, academic_year, term, is_final_term, school_id
       FROM system_settings
       WHERE id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)`,
      [current_setting_id, schoolId]
    );

    if (settingRes.rows.length === 0) {
      return NextResponse.json({ error: "ไม่พบข้อมูลปีการศึกษา/เทอมที่เลือก" }, { status: 404 });
    }

    const setting = settingRes.rows[0];
    if (setting.is_final_term !== true) {
      return NextResponse.json(
        {
          error:
            'สามารถอนุมัติจบการศึกษาได้เฉพาะ "เทอมสุดท้ายของปีการศึกษา" เท่านั้น กรุณาตั้งค่าเทอมสุดท้ายในหน้าตั้งค่าปีการศึกษาก่อน',
        },
        { status: 400 }
      );
    }

    const resolvedSchoolId: string | null = setting.school_id || schoolId;
    const resolvedGraduationYear =
      String(graduation_year || setting.academic_year || new Date(graduation_date).getFullYear()).trim();

    // 2. Determine the single target graduating classroom
    let targetClassroomId: string | null = null;

    if (typeof graduating_classroom_id === "string" && graduating_classroom_id.trim()) {
      const validClsRes = await client.query(
        `SELECT id FROM classrooms
         WHERE setting_id = $1
           AND id = $2::uuid
           AND is_graduating = true
           AND ($3::uuid IS NULL OR school_id = $3 OR school_id IS NULL)
         LIMIT 1`,
        [current_setting_id, graduating_classroom_id.trim(), resolvedSchoolId]
      );
      targetClassroomId = validClsRes.rows[0] ? String(validClsRes.rows[0].id) : null;
    } else if (Array.isArray(graduating_classroom_ids)) {
      if (graduating_classroom_ids.length === 0) {
        return NextResponse.json(
          { error: "กรุณาเลือกชั้นเรียนที่จะอนุมัติจบการศึกษา" },
          { status: 400 }
        );
      }
      if (graduating_classroom_ids.length > 1) {
        return NextResponse.json(
          { error: "สามารถเลือกชั้นเรียนจบการศึกษาได้เพียง 1 ชั้นเรียนเท่านั้น" },
          { status: 400 }
        );
      }
      const validClsRes = await client.query(
        `SELECT id FROM classrooms
         WHERE setting_id = $1
           AND id = $2::uuid
           AND is_graduating = true
           AND ($3::uuid IS NULL OR school_id = $3 OR school_id IS NULL)
         LIMIT 1`,
        [current_setting_id, graduating_classroom_ids[0], resolvedSchoolId]
      );
      targetClassroomId = validClsRes.rows[0] ? String(validClsRes.rows[0].id) : null;
    } else {
      const flaggedClsRes = await client.query(
        `SELECT id FROM classrooms
         WHERE setting_id = $1
           AND is_graduating = true
           AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)
         LIMIT 1`,
        [current_setting_id, resolvedSchoolId]
      );
      targetClassroomId = flaggedClsRes.rows[0] ? String(flaggedClsRes.rows[0].id) : null;
    }

    if (!targetClassroomId) {
      return NextResponse.json(
        {
          error:
            'ยังไม่ได้กำหนดชั้นเรียนจบการศึกษาในเทอมนี้ กรุณาติ๊ก "เป็นชั้นสุดท้าย (จบการศึกษา)" ที่หน้าจัดการชั้นเรียนก่อน',
        },
        { status: 400 }
      );
    }

    // 3. Query active students in the graduating classroom
    let studentQuery = `
      SELECT s.id, s.name, s.student_id, c.id AS classroom_id, c.name AS classroom_name
      FROM students s
      JOIN classroom_students cs ON cs.student_id = s.id AND cs.setting_id = $1
      JOIN classrooms c ON c.id = cs.classroom_id
      WHERE COALESCE(s.status, 'active') = 'active'
        AND c.id = $2::uuid
        AND ($3::uuid IS NULL OR s.school_id = $3 OR s.school_id IS NULL)
    `;
    const queryParams: unknown[] = [current_setting_id, targetClassroomId, resolvedSchoolId];

    if (Array.isArray(student_ids) && student_ids.length > 0) {
      studentQuery += ` AND s.id = ANY($4::uuid[])`;
      queryParams.push(student_ids);
    }

    const studentsRes = await client.query(studentQuery, queryParams);
    const graduatingStudents = studentsRes.rows;

    // 4. Mark students (and their user accounts) as graduated inside a transaction
    // Note: Grade promotion is intentionally disabled for now — only graduation is performed.
    await client.query("BEGIN");

    let graduatedCount = 0;
    const logDetails: string[] = [];

    for (const student of graduatingStudents) {
      await client.query(
        `UPDATE students
         SET status = 'graduated',
             graduation_date = $1,
             graduation_year = $2,
             status_updated_at = NOW(),
             status_note = 'อนุมัติจบการศึกษาโดยผู้ดูแลระบบ'
         WHERE id = $3`,
        [graduation_date, resolvedGraduationYear, student.id]
      );

      if (student.student_id) {
        await client.query(
          `UPDATE users
           SET status = 'graduated'
           WHERE student_id = $1
             AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)`,
          [student.student_id, resolvedSchoolId]
        );
      }

      graduatedCount++;
      logDetails.push(`🎓 ${student.name} (${student.classroom_name}) -> จบการศึกษาแล้ว`);
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      graduatedCount,
      promotedCount: 0,
      totalProcessed: graduatingStudents.length,
      academicYear: setting.academic_year,
      logDetails,
    });
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Error in batch-promote (graduation) route:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(req: NextRequest) {
  const permError = await requirePermission(req, "students.promote");
  if (permError) return permError;

  const client = await pool.connect();
  try {
    const context = await getSchoolContext(req);
    const schoolId = context?.schoolId || null;

    const { current_setting_id, graduating_classroom_id, student_ids } = await req.json();

    if (!current_setting_id || !graduating_classroom_id) {
      return NextResponse.json(
        { error: "กรุณาระบุปีการศึกษาและชั้นเรียนที่ต้องการยกเลิกการอนุมัติจบการศึกษา" },
        { status: 400 }
      );
    }

    const settingRes = await client.query(
      `SELECT id, academic_year, term, is_final_term, school_id
       FROM system_settings
       WHERE id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)`,
      [current_setting_id, schoolId]
    );

    if (settingRes.rows.length === 0) {
      return NextResponse.json({ error: "ไม่พบข้อมูลปีการศึกษา/เทอมที่เลือก" }, { status: 404 });
    }

    const setting = settingRes.rows[0];
    const resolvedSchoolId: string | null = setting.school_id || schoolId;

    const validClsRes = await client.query(
      `SELECT id, name FROM classrooms
       WHERE setting_id = $1
         AND id = $2::uuid
         AND ($3::uuid IS NULL OR school_id = $3 OR school_id IS NULL)
       LIMIT 1`,
      [current_setting_id, String(graduating_classroom_id).trim(), resolvedSchoolId]
    );

    if (validClsRes.rows.length === 0) {
      return NextResponse.json({ error: "ไม่พบชั้นเรียนที่เลือกในภาคเรียนนี้" }, { status: 404 });
    }

    const targetClassroomId = String(validClsRes.rows[0].id);

    let studentQuery = `
      SELECT s.id, s.name, s.student_id, c.name AS classroom_name
      FROM students s
      JOIN classroom_students cs ON cs.student_id = s.id AND cs.setting_id = $1
      JOIN classrooms c ON c.id = cs.classroom_id
      WHERE s.status = 'graduated'
        AND c.id = $2::uuid
        AND ($3::uuid IS NULL OR s.school_id = $3 OR s.school_id IS NULL)
    `;
    const queryParams: unknown[] = [current_setting_id, targetClassroomId, resolvedSchoolId];

    if (Array.isArray(student_ids) && student_ids.length > 0) {
      studentQuery += ` AND s.id = ANY($4::uuid[])`;
      queryParams.push(student_ids);
    }

    const studentsRes = await client.query(studentQuery, queryParams);
    const graduatedStudents = studentsRes.rows;

    if (graduatedStudents.length === 0) {
      return NextResponse.json(
        { error: "ไม่พบนักเรียนที่มีสถานะจบการศึกษาในชั้นเรียนนี้" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    let revertedCount = 0;
    for (const student of graduatedStudents) {
      await client.query(
        `UPDATE students
         SET status = 'active',
             graduation_date = NULL,
             graduation_year = NULL,
             status_updated_at = NOW(),
             status_note = 'ยกเลิกการอนุมัติจบการศึกษาโดยผู้ดูแลระบบ'
         WHERE id = $1`,
        [student.id]
      );

      if (student.student_id) {
        await client.query(
          `UPDATE users
           SET status = 'active'
           WHERE student_id = $1
             AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)`,
          [student.student_id, resolvedSchoolId]
        );
      }

      revertedCount++;
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      revertedCount,
      academicYear: setting.academic_year,
      classroomName: validClsRes.rows[0].name,
    });
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Error in batch-promote (cancel graduation) route:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    client.release();
  }
}
