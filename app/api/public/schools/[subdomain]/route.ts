import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/db";

const PUBLIC_CACHE_HEADERS = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" };

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  const { subdomain } = await params;
  const param = (subdomain || "").trim();
  if (!param) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(param);
    let query = "";
    const queryParams = [param];

    if (isUuid) {
      query = "SELECT id, name, name_en, name_jawi, village_thai, village_rumi, village_jawi, subdomain, logo_url, logo_drive_file_id, address, phone, email, enabled_modules FROM public.schools WHERE id = $1 AND is_active = true";
    } else {
      query = "SELECT id, name, name_en, name_jawi, village_thai, village_rumi, village_jawi, subdomain, logo_url, logo_drive_file_id, address, phone, email, enabled_modules FROM public.schools WHERE LOWER(subdomain) = LOWER($1) AND is_active = true";
    }

    const fallbackQuery = isUuid
      ? "SELECT id, name, name_en, subdomain, logo_url, address, phone, email FROM public.schools WHERE id = $1 AND is_active = true"
      : "SELECT id, name, name_en, subdomain, logo_url, address, phone, email FROM public.schools WHERE LOWER(subdomain) = LOWER($1) AND is_active = true";

    let result;
    try {
      result = await pool.query(query, queryParams);
    } catch (err) {
      if ((err as { code?: string })?.code !== "42703") throw err;
      result = await pool.query(fallbackQuery, queryParams);
    }

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    return NextResponse.json(result.rows[0], { headers: PUBLIC_CACHE_HEADERS });
  } catch (error: unknown) {
    console.error("GET /api/public/schools/[subdomain] error:", error);
    const message = error instanceof Error ? error.message : "Failed to fetch school info";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
