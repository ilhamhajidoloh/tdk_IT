import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import pool from "@/app/lib/db";
import { verifyUser } from "@/app/lib/verifyUser";

const PROTECTED_ROLES = ["admin", "super_admin"];

/**
 * Admin-level accounts cannot be edited, deleted, reset or resigned through
 * the users API (not even by co-admins). An admin may edit their own
 * account when allowSelf is set; deleting/resigning is never allowed. Returns a 403 response when the
 * target user is protected, otherwise null.
 */
export async function rejectProtectedUser(
  req: NextRequest,
  id: string,
  options: { allowSelf?: boolean } = {}
): Promise<NextResponse | null> {
  const { rows } = await pool.query("SELECT role FROM users WHERE id = $1", [id]);
  if (rows.length > 0 && PROTECTED_ROLES.includes(rows[0].role)) {
    if (options.allowSelf) {
      const me = await verifyUser(req);
      if (me && me.id === id && me.role === rows[0].role) return null;
    }
    return NextResponse.json(
      { error: "ไม่สามารถแก้ไข ลบ หรือรีเซ็ตบัญชีแอดมินหลักได้" },
      { status: 403 }
    );
  }
  return null;
}
