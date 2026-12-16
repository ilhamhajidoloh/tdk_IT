import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { checkGradeAccess } from "@/app/lib/gradeAccess";
import { checkScores, parseScore } from "@/app/lib/gradeRules";
import { getGradeReleaseState } from "@/app/lib/gradeReleaseQuery";

const DEFAULT_SCHOOL_ID = "00000000-0000-0000-0000-000000000001";

function formatRow(row: Record<string, unknown> | null | undefined) {
  if (!row) return row;
  return {
    ...row,
    midterm_score: row.midterm_score !== null ? Number(row.midterm_score) : null,
    final_score: row.final_score !== null ? Number(row.final_score) : null,
  };
}

export async function GET(req: NextRequest) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const schoolContext = await getSchoolContext(req);
  const schoolId = schoolContext?.schoolId || DEFAULT_SCHOOL_ID;

  let studentId = req.nextUrl.searchParams.get("studentId");
  if (user.role === "student") {
    if (!user.student_id || (studentId && studentId !== user.student_id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    studentId = user.student_id;
  }
  const term = req.nextUrl.searchParams.get("term");

  let query = "SELECT * FROM grades WHERE school_id = $1";
  const params: (string | string[])[] = [schoolId];

  if (studentId) {
    params.push(studentId);
    query += ` AND student_id = $${params.length}`;
  }
  if (term) {
    params.push(term);
    query += ` AND term = $${params.length}`;
  }

  // Unreleased results must not reach a student's browser at all.
  if (user.role === "student") {
    const { releasedTerms } = await getGradeReleaseState(schoolId);
    params.push(releasedTerms);
    query += ` AND term = ANY($${params.length})`;
  }

  query += " ORDER BY student_id, subject";
  const result = await pool.query(query, params);
  return NextResponse.json(result.rows.map(formatRow));
}

export async function POST(req: NextRequest) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "student") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const schoolContext = await getSchoolContext(req);
  const schoolId = schoolContext?.schoolId || DEFAULT_SCHOOL_ID;

  const { student_id, subject, midterm_score, final_score, term } = await req.json();

  if (!student_id || !subject || !term) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!schoolContext) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const midterm = parseScore(midterm_score);
  const final = parseScore(final_score);
  if (midterm === undefined || final === undefined) {
    return NextResponse.json({ error: "คะแนนต้องเป็นตัวเลข" }, { status: 400 });
  }

  // Checked here so ownership, the entry window and score limits cannot be
  // bypassed by calling the API directly.
  const access = await checkGradeAccess(schoolContext, { studentId: student_id, subject, term, schoolId });
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: 403 });

  const existing = await pool.query(
    "SELECT midterm_score, final_score FROM grades WHERE student_id = $1 AND subject = $2 AND term = $3 AND school_id = $4",
    [student_id, subject, term, schoolId]
  );
  const stored = formatRow(existing.rows[0]);
  const scoreError = checkScores(
    { midterm, final },
    access.limits,
    stored ? { midterm: stored.midterm_score, final: stored.final_score } : undefined
  );
  if (scoreError) return NextResponse.json({ error: scoreError }, { status: 400 });

  // Upsert — ถ้ามีอยู่แล้ว (student+subject+term) ให้ update แทน insert
  const result = await pool.query(
    `INSERT INTO grades (student_id, subject, midterm_score, final_score, term, school_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT ON CONSTRAINT unique_student_subject_term
     DO UPDATE SET midterm_score = EXCLUDED.midterm_score, final_score = EXCLUDED.final_score
     RETURNING *`,
    [student_id, subject, midterm, final, term, schoolId]
  );

  return NextResponse.json(formatRow(result.rows[0]), { status: 201 });
}
