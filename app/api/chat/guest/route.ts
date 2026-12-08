import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { ensureChatTables } from "@/app/lib/chatDb";

export async function POST(req: NextRequest) {
  await ensureChatTables();
  const { guestName, sessionId, school } = await req.json();

  if (!guestName?.trim() || !sessionId?.trim()) {
    return NextResponse.json({ error: "guestName and sessionId are required" }, { status: 400 });
  }

  const sanitizedName = guestName.trim().slice(0, 100);
  const sanitizedSession = sessionId.trim().slice(0, 255);

  const schoolParam = (typeof school === "string" ? school : null) || req.nextUrl.searchParams.get("school");
  let targetSchoolId: string | null = null;
  if (schoolParam?.trim()) {
    const schoolRes = await pool.query(
      `SELECT id FROM public.schools
       WHERE is_active = true
         AND (LOWER(subdomain) = LOWER($1) OR id::text = $1)
       LIMIT 1`,
      [schoolParam.trim()]
    );
    targetSchoolId = schoolRes.rows[0]?.id ?? null;
  }

  // check if guest conversation already exists
  const existing = await pool.query(
    `SELECT c.id FROM chat_conversations c
     JOIN chat_participants p ON p.conversation_id = c.id
     WHERE c.type = 'guest' AND p.guest_session_id = $1`,
    [sanitizedSession]
  );

  if (existing.rows.length > 0) {
    return NextResponse.json({ conversationId: existing.rows[0].id });
  }

  // find an admin in the target school to connect to
  const admin = targetSchoolId
    ? await pool.query(
        `SELECT id, school_id FROM users WHERE role = 'admin' AND school_id = $1 ORDER BY id LIMIT 1`,
        [targetSchoolId]
      )
    : await pool.query(
        `SELECT id, school_id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`
      );
  if (admin.rows.length === 0) {
    return NextResponse.json({ error: "No admin available" }, { status: 500 });
  }

  const convSchoolId = targetSchoolId || admin.rows[0].school_id || "00000000-0000-0000-0000-000000000001";
  const conv = await pool.query(
    `INSERT INTO chat_conversations (type, school_id) VALUES ('guest', $1) RETURNING id`,
    [convSchoolId]
  );
  const convId = conv.rows[0].id;

  // add guest participant and admin participant
  await pool.query(
    `INSERT INTO chat_participants (conversation_id, guest_name, guest_session_id)
     VALUES ($1, $2, $3)`,
    [convId, sanitizedName, sanitizedSession]
  );

  await pool.query(
    `INSERT INTO chat_participants (conversation_id, user_id)
     VALUES ($1, $2)`,
    [convId, admin.rows[0].id]
  );

  return NextResponse.json({ conversationId: convId });
}

export async function DELETE(req: NextRequest) {
  await ensureChatTables();
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
  }

  // find and delete guest conversations
  const conversations = await pool.query(
    `SELECT c.id FROM chat_conversations c
     JOIN chat_participants p ON p.conversation_id = c.id
     WHERE c.type = 'guest' AND p.guest_session_id = $1`,
    [sessionId]
  );

  for (const conv of conversations.rows) {
    await pool.query(`DELETE FROM chat_messages WHERE conversation_id = $1`, [conv.id]);
    await pool.query(`DELETE FROM chat_participants WHERE conversation_id = $1`, [conv.id]);
    await pool.query(`DELETE FROM chat_conversations WHERE id = $1`, [conv.id]);
  }

  return NextResponse.json({ success: true });
}
