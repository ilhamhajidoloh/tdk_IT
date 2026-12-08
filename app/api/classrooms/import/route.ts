import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin } from "@/app/lib/verifyAdmin";
import { getSchoolContext } from "@/app/lib/schoolContext";
import pool from "@/app/lib/db";

export async function POST(req: NextRequest) {
  if (!await verifyAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const context = await getSchoolContext(req);
  const { setting_id, items } = await req.json();
  if (!setting_id || !items || !Array.isArray(items)) {
    return NextResponse.json({ error: "Missing required fields: setting_id, items" }, { status: 400 });
  }

  const client = await pool.connect();
  try {
    const settingRes = await client.query(
      "SELECT school_id FROM system_settings WHERE id = $1 LIMIT 1",
      [setting_id]
    );
    if (settingRes.rows.length === 0) {
      return NextResponse.json({ error: "ไม่พบข้อมูลภาคเรียนที่เลือก" }, { status: 404 });
    }
    const settingSchoolId: string | null = settingRes.rows[0].school_id ?? null;
    if (!context?.isSuperAdmin && settingSchoolId && context?.schoolId && settingSchoolId !== context.schoolId) {
      return NextResponse.json({ error: "Forbidden: Cannot modify other school's data" }, { status: 403 });
    }
    const schoolId = settingSchoolId || context?.schoolId || "00000000-0000-0000-0000-000000000001";

    await client.query("BEGIN");

    // Extract unique classroom names
    const classroomNames = Array.from(new Set(
      items
        .map(i => i.classroom_name ? String(i.classroom_name).trim() : null)
        .filter(Boolean)
    )) as string[];

    const classroomMap = new Map<string, string>();

    let existingCount = 0;

    if (classroomNames.length > 0) {
      // Find existing classrooms for this setting & school
      const existingRes = await client.query(
        "SELECT id, name FROM classrooms WHERE setting_id = $1 AND school_id = $2 AND name = ANY($3)",
        [setting_id, schoolId, classroomNames]
      );
      
      existingCount = existingRes.rows.length;
      for (const row of existingRes.rows) {
        classroomMap.set(row.name, row.id);
      }

      // Insert missing classrooms
      const missingNames = classroomNames.filter(name => !classroomMap.has(name));
      if (missingNames.length > 0) {
        for (const name of missingNames) {
          const insertRes = await client.query(
            "INSERT INTO classrooms (name, setting_id, school_id) VALUES ($1, $2, $3) RETURNING id",
            [name, setting_id, schoolId]
          );
          classroomMap.set(name, insertRes.rows[0].id);
        }
      }
    }

    // Assign students to classrooms
    let updatedCount = 0;
    for (const item of items) {
      const studentId = item.student_id ? String(item.student_id).trim() : null;
      const studentName = item.name ? String(item.name).trim() : null;
      const classroomName = item.classroom_name ? String(item.classroom_name).trim() : null;

      if ((studentId || studentName) && classroomName) {
        const classId = classroomMap.get(classroomName);
        if (classId) {
          const studentRes = studentId
            ? await client.query(
                "SELECT id FROM students WHERE student_id = $1 AND school_id = $2",
                [studentId, schoolId]
              )
            : await client.query(
                "SELECT id FROM students WHERE name = $1 AND school_id = $2",
                [studentName, schoolId]
              );

          for (const row of studentRes.rows) {
            await client.query(
              `INSERT INTO classroom_students (student_id, classroom_id, setting_id, school_id)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (student_id, setting_id)
               DO UPDATE SET classroom_id = excluded.classroom_id, school_id = excluded.school_id`,
              [row.id, classId, setting_id, schoolId]
            );
            updatedCount++;
          }
        }
      }
    }

    await client.query("COMMIT");
    return NextResponse.json({ 
      success: true, 
      classroomsCreated: classroomNames.length - existingCount,
      studentsAssigned: updatedCount 
    }, { status: 200 });

  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Classroom import error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}
