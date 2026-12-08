import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin } from "@/app/lib/verifyAdmin";
import { getSchoolContext } from "@/app/lib/schoolContext";
import pool from "@/app/lib/db";

export async function POST(req: NextRequest) {
  if (!await verifyAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const context = await getSchoolContext(req);
  const schoolId = context?.schoolId || "00000000-0000-0000-0000-000000000001";

  try {
    // 1. Get retention years setting for this school
    const settingRes = await pool.query(
      "SELECT data_retention_years FROM system_settings WHERE school_id = $1 OR school_id IS NULL ORDER BY id DESC LIMIT 1",
      [schoolId]
    );
    const retentionYears = Number(settingRes.rows[0]?.data_retention_years ?? 5);

    const currentYearBE = new Date().getFullYear() + 543;
    const thresholdYearBE = currentYearBE - retentionYears;

    // 2. Find eligible students in this school
    const eligibleStudents = await pool.query(
      `SELECT id, name, student_id, status, graduation_year
       FROM students
       WHERE (school_id = $3 OR school_id IS NULL)
         AND status IN ('graduated', 'resigned')
         AND (
           status_updated_at < NOW() - ($1 || ' years')::INTERVAL
           OR (graduation_year ~ '^[0-9]+$' AND graduation_year::int <= $2)
         )`,
      [retentionYears, thresholdYearBE, schoolId]
    );

    let processedCount = 0;
    let attendanceDeletedRows = 0;
    let chatDeletedRows = 0;

    for (const student of eligibleStudents.rows) {
      const studentCode = student.student_id;
      if (!studentCode) continue;

      // 3. Digest GPA summaries to student_gpa_digests before purging daily logs
      const gradesRes = await pool.query(
        `SELECT term, SUM(COALESCE(midterm_score, 0) + COALESCE(final_score, 0)) as total_score, COUNT(id) as total_subjects
         FROM grades
         WHERE student_id = $1 AND (school_id = $2 OR school_id IS NULL)
         GROUP BY term`,
        [studentCode, schoolId]
      );

      for (const g of gradesRes.rows) {
        await pool.query(
          `INSERT INTO student_gpa_digests (student_id, academic_year, term, gpa, total_credits, grade_summary_json)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING`,
          [
            student.id,
            g.term?.split("-")[0] || String(thresholdYearBE),
            g.term || "1",
            g.total_subjects > 0 ? (g.total_score / (g.total_subjects * 100)) * 4.0 : 0,
            g.total_subjects,
            JSON.stringify(g),
          ]
        );
      }

      // 4. Purge detailed daily logs (attendance_records) for this school
      const delAtt = await pool.query(
        "DELETE FROM attendance_records WHERE student_id = $1 AND (school_id = $2 OR school_id IS NULL)",
        [studentCode, schoolId]
      );
      attendanceDeletedRows += delAtt.rowCount || 0;

      // Update student status to 'expired'
      await pool.query("UPDATE students SET status = 'expired', status_note = $1 WHERE id = $2 AND (school_id = $3 OR school_id IS NULL)", [
        `การจัดเก็บข้อมูลพ้นกำหนด ${retentionYears} ปี (ประมวลผลล้างไฟล์ส่วนเกินเรียบร้อย)`,
        student.id,
        schoolId,
      ]);
      await pool.query(
        "UPDATE users SET status = 'expired' WHERE student_id = $1 AND (school_id = $2 OR school_id IS NULL)",
        [studentCode, schoolId]
      );

      processedCount++;
    }

    const savedMb = ((attendanceDeletedRows * 0.5 + chatDeletedRows * 1.5 + processedCount * 1.0) / 1024).toFixed(2);

    return NextResponse.json({
      success: true,
      retention_years: retentionYears,
      processed_students: processedCount,
      purged_attendance_rows: attendanceDeletedRows,
      approx_saved_mb: savedMb,
    });
  } catch (error: any) {
    console.error("Error in retention-cleanup:", error);
    return NextResponse.json({ error: error.message || "Retention cleanup failed" }, { status: 500 });
  }
}
