import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";
import { assertRowInSchool } from "@/app/lib/schoolScope";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await verifyUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "student") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "grades", id, "Grade not found");
  if (scopeError) return scopeError;

  await pool.query("DELETE FROM grades WHERE id = $1", [id]);
  return NextResponse.json({ success: true });
}
