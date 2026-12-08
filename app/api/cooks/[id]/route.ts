import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin } from "@/app/lib/verifyAdmin";
import pool from "@/app/lib/db";
import { assertRowInSchool } from "@/app/lib/schoolScope";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await verifyAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized / Forbidden" }, { status: 401 });
  }
  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "cooks", id, "Cook not found");
  if (scopeError) return scopeError;
  const { name } = await req.json();
  if (!name?.trim()) {
    return NextResponse.json({ error: "Missing name" }, { status: 400 });
  }
  const result = await pool.query("UPDATE cooks SET name = $1 WHERE id = $2 RETURNING *", [name.trim(), id]);
  if (result.rows.length === 0) {
    return NextResponse.json({ error: "Cook not found" }, { status: 404 });
  }
  return NextResponse.json(result.rows[0]);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await verifyAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized / Forbidden" }, { status: 401 });
  }
  const { id } = await params;
  const scopeError = await assertRowInSchool(req, "cooks", id, "Cook not found");
  if (scopeError) return scopeError;
  await pool.query("DELETE FROM cooks WHERE id = $1", [id]);
  return NextResponse.json({ success: true });
}
