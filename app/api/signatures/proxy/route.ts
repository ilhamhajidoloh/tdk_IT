import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";
import { getSignatureFromOracle } from "@/app/lib/oracleStorage";
import { getSchoolContext } from "@/app/lib/schoolContext";
import { scopedSchoolId } from "@/app/lib/schoolScope";

export async function GET(req: NextRequest) {
  const context = await getSchoolContext(req);
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Signatures are only served to users of the school they belong to.
  const schoolId = scopedSchoolId(context);

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type"); // "academic_head" | "teacher"
    const id = searchParams.get("id");
    const settingId = searchParams.get("settingId");

    if (!type || !id) {
      return NextResponse.json({ error: "Missing required query parameters: type and id" }, { status: 400 });
    }

    let signatureKey: string | null = null;

    if (type === "academic_head") {
      // id is settingId
      const res = await pool.query(
        "SELECT academic_head_signature_key FROM system_settings WHERE id = $1 AND ($2::uuid IS NULL OR school_id = $2 OR school_id IS NULL)",
        [id, schoolId]
      );
      signatureKey = res.rows[0]?.academic_head_signature_key || null;
    } else if (type === "teacher") {
      // id is teacher's user_id
      if (settingId) {
        const res = await pool.query(
          "SELECT signature_key FROM teacher_term_signatures WHERE user_id = $1 AND setting_id = $2 AND ($3::uuid IS NULL OR school_id = $3)",
          [id, settingId, schoolId]
        );
        signatureKey = res.rows[0]?.signature_key || null;
      }

      // If no signature found for this specific term, fallback to latest signature of this teacher
      if (!signatureKey) {
        const fallbackRes = await pool.query(
          "SELECT signature_key FROM teacher_term_signatures WHERE user_id = $1 AND ($2::uuid IS NULL OR school_id = $2) ORDER BY updated_at DESC LIMIT 1",
          [id, schoolId]
        );
        signatureKey = fallbackRes.rows[0]?.signature_key || null;
      }
    } else {
      return NextResponse.json({ error: "Invalid signature type" }, { status: 400 });
    }

    if (!signatureKey) {
      return new NextResponse(null, { status: 404 });
    }

    const file = await getSignatureFromOracle(signatureKey);
    if (!file) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error: unknown) {
    console.error("Error retrieving signature from Oracle Storage:", error);
    return NextResponse.json(
      { error: "Failed to fetch signature", details: (error as Error).message },
      { status: 500 }
    );
  }
}

