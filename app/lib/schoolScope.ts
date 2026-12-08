import { NextRequest, NextResponse } from "next/server";
import pool from "./db";
import { getSchoolContext, type SchoolContext } from "./schoolContext";

export const DEFAULT_SCHOOL_ID = "00000000-0000-0000-0000-000000000001";

// Tables that carry a school_id column. Only these names may be passed to the
// helpers below, because they are interpolated into SQL.
const SCOPED_TABLES = new Set([
  "system_settings",
  "users",
  "classrooms",
  "students",
  "classroom_students",
  "subjects",
  "subject_classrooms",
  "subject_teachers",
  "grades",
  "schedule_periods",
  "class_schedules",
  "chat_conversations",
  "evaluation_topics",
  "evaluation_records",
  "correspondence_books",
  "news",
  "teacher_duty_groups",
  "cooks",
  "cook_duty_groups",
  "duty_settings",
  "school_holidays",
  "attendance_records",
  "calendar_events",
]);

export type ScopedTable =
  | "system_settings"
  | "users"
  | "classrooms"
  | "students"
  | "classroom_students"
  | "subjects"
  | "subject_classrooms"
  | "subject_teachers"
  | "grades"
  | "schedule_periods"
  | "class_schedules"
  | "chat_conversations"
  | "evaluation_topics"
  | "evaluation_records"
  | "correspondence_books"
  | "news"
  | "teacher_duty_groups"
  | "cooks"
  | "cook_duty_groups"
  | "duty_settings"
  | "school_holidays"
  | "attendance_records"
  | "calendar_events";

/**
 * The school a caller is limited to. Returns null for a super admin, who may
 * act on any school.
 */
export function scopedSchoolId(context: SchoolContext | null): string | null {
  if (context?.isSuperAdmin) return null;
  return context?.schoolId || DEFAULT_SCHOOL_ID;
}

/**
 * Confirms that the rows of `table` matched by `ids` belong to the caller's
 * school. Rows from before multi-school support (school_id IS NULL) are allowed.
 * Returns an error response to send back, or null when every row is in scope.
 */
export async function assertRowsInSchool(
  req: NextRequest,
  table: ScopedTable,
  ids: unknown[],
  notFoundMessage = "Not found"
): Promise<NextResponse | null> {
  if (!SCOPED_TABLES.has(table)) throw new Error(`Table ${table} is not school-scoped`);

  // Empty values are skipped so optional references can be passed straight from a request body.
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => id !== null && id !== undefined && id !== "").map((id) => String(id)))
  );
  if (uniqueIds.length === 0) return null;

  const context = await getSchoolContext(req);
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const schoolId = scopedSchoolId(context);
  let found = 0;
  try {
    // $1 is left untyped so Postgres reads it as an array of the id column's type
    // and can use the primary key index.
    const result = await pool.query(
      `SELECT id FROM ${table}
       WHERE id = ANY($1)
         AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)`,
      [uniqueIds, schoolId]
    );
    found = result.rows.length;
  } catch (err) {
    // An id that is not valid for the column type cannot match any row.
    if ((err as { code?: string })?.code !== "22P02") throw err;
  }

  // Rows from another school are reported as missing so their existence is not revealed.
  if (found !== uniqueIds.length) {
    return NextResponse.json({ error: notFoundMessage }, { status: 404 });
  }
  return null;
}

export function assertRowInSchool(
  req: NextRequest,
  table: ScopedTable,
  id: unknown,
  notFoundMessage?: string
): Promise<NextResponse | null> {
  return assertRowsInSchool(req, table, [id], notFoundMessage);
}

/** Confirms that a system_settings row (academic year/term) belongs to the caller's school. */
export function assertSettingInSchool(req: NextRequest, settingId: unknown): Promise<NextResponse | null> {
  return assertRowInSchool(req, "system_settings", settingId, "ไม่พบข้อมูลภาคเรียนที่เลือก");
}
