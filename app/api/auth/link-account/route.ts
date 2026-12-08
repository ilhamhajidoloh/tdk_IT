import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import bcrypt from "bcrypt";
import pool from "@/app/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { email, provider, sig, username, role, password, school } = await req.json();

    const isSuperAdmin = role === "super_admin";

    if (!email || !provider || !sig || !username || !role || !password || (!isSuperAdmin && !school)) {
      return NextResponse.json(
        { error: "ข้อมูลไม่ครบถ้วนสำหรับการเชื่อมโยงบัญชี" },
        { status: 400 }
      );
    }

    // 1. Verify HMAC Signature
    const secret = process.env.NEXTAUTH_SECRET || "fallback-secret";
    const data = `${email}:${provider}`;
    const expectedSignature = createHmac("sha256", secret).update(data).digest("hex");

    if (sig !== expectedSignature) {
      return NextResponse.json(
        { error: "คำขอผูกบัญชีไม่ถูกต้องหรือลายเซ็นหมดอายุ" },
        { status: 400 }
      );
    }

    // 2. Check if the email is already in use by another user
    const emailCheck = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
      [email]
    );
    if (emailCheck.rows.length > 0) {
      return NextResponse.json(
        { error: "อีเมลนี้ถูกใช้งานโดยผู้ใช้อื่นในระบบแล้ว" },
        { status: 400 }
      );
    }

    // 3. Find the user by username/student_id and role
    const dbRole = role === "staff" ? "admin" : role;
    const result = isSuperAdmin
      ? await pool.query(
          `SELECT u.id, u.password, u.email
           FROM users u
           WHERE u.username = $1
             AND u.role = 'super_admin'
           LIMIT 1`,
          [username]
        )
      : await pool.query(
          `SELECT u.id, u.password, u.email
           FROM users u
           WHERE (u.username = $1 OR u.student_id = $1)
             AND u.role = $2
             AND EXISTS (
               SELECT 1
               FROM public.schools s
               WHERE s.id = u.school_id
                 AND s.is_active = true
                 AND (LOWER(s.subdomain) = LOWER($3) OR s.id::text = $3)
             )
           LIMIT 1`,
          [username, dbRole, school]
        );

    const user = result.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "ไม่พบชื่อผู้ใช้หรือรหัสประจำตัวนี้ในระบบสำหรับบทบาทที่เลือก" },
        { status: 400 }
      );
    }

    // 4. Verify password
    if (!user.password) {
      return NextResponse.json(
        { error: "บัญชีนี้ยังไม่ได้กำหนดรหัสผ่าน กรุณาติดต่อแอดมิน" },
        { status: 400 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "รหัสผ่านไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    // 5. Update user's email
    await pool.query("UPDATE users SET email = $1 WHERE id = $2", [email, user.id]);

    return NextResponse.json({
      success: true,
      message: "เชื่อมต่ออีเมลสำเร็จแล้ว",
    });
  } catch (error: any) {
    console.error("Link account error:", error);
    return NextResponse.json(
      { error: error.message || "เกิดข้อผิดพลาดในการเชื่อมโยงบัญชี" },
      { status: 500 }
    );
  }
}
