// One place for the teacher portal's API calls, so a lost connection and a
// rejected request both come back as a message the teacher can act on.

export type RequestResult<T> = { ok: true; data: T } | { ok: false; error: string };

const STATUS_MESSAGES: Record<number, string> = {
  400: "ข้อมูลไม่ถูกต้อง",
  401: "หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่",
  403: "ไม่มีสิทธิ์ทำรายการนี้",
  404: "ไม่พบข้อมูลนี้ในระบบ",
};

export async function request<T>(url: string, init?: RequestInit): Promise<RequestResult<T>> {
  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => null);
    if (res.ok) {
      return data === null
        ? { ok: false, error: "เซิร์ฟเวอร์ส่งข้อมูลกลับมาไม่ครบ" }
        : { ok: true, data: data as T };
    }
    // Show the server's reason only when it was written for the teacher (Thai).
    const reason = typeof data?.error === "string" && /[ก-๙]/.test(data.error) ? data.error : null;
    return { ok: false, error: reason ?? STATUS_MESSAGES[res.status] ?? `เซิร์ฟเวอร์ขัดข้อง (${res.status})` };
  } catch {
    return { ok: false, error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจอินเทอร์เน็ต" };
  }
}

/** For loads: throws instead of letting a failure look like an empty list. */
export async function getList<T>(url: string, init?: RequestInit): Promise<T[]> {
  const result = await request<T[]>(url, init);
  if (!result.ok) throw new Error(result.error);
  if (!Array.isArray(result.data)) throw new Error("รูปแบบข้อมูลไม่ถูกต้อง");
  return result.data;
}
