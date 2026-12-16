import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import pool from "@/app/lib/db";
import { assertRowInSchool } from "@/app/lib/schoolScope";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = token.id as string;
  const role = token.role as string;

  const { score_display_mode } = await req.json();
  if (score_display_mode !== "separate" && score_display_mode !== "combined") {
    return NextResponse.json({ error: "Invalid score_display_mode" }, { status: 400 });
  }

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "subjects", id, "Subject not found");
  if (scopeError) return scopeError;

  const subjectResult = await pool.query("SELECT teacher_id, subject_type FROM subjects WHERE id = $1", [id]);
  if (subjectResult.rows.length === 0) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }
  const subject = subjectResult.rows[0];

  let teaches = subject.teacher_id === userId;
  if (!teaches && role !== "admin") {
    const coTeacher = await pool.query(
      "SELECT 1 FROM subject_teachers WHERE subject_id = $1 AND user_id = $2 LIMIT 1",
      [id, userId]
    );
    teaches = coTeacher.rows.length > 0;
  }

  if (role !== "admin" && !teaches) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (subject.subject_type !== "activity") {
    return NextResponse.json({ error: "Only activity subjects support score display mode" }, { status: 400 });
  }

  const result = await pool.query(
    "UPDATE subjects SET score_display_mode = $1 WHERE id = $2 RETURNING *",
    [score_display_mode, id]
  );

  return NextResponse.json(result.rows[0]);
}
