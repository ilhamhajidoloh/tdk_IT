export interface EnabledModules {
  news?: boolean;
  duty?: boolean;
  attendance?: boolean;
  evaluations?: boolean;
  correspondence?: boolean;
  grades?: boolean;
  schedule?: boolean;
}

export interface School {
  id: string;
  name: string;
  name_en?: string | null;
  name_jawi?: string | null;
  village_thai?: string | null;
  village_rumi?: string | null;
  village_jawi?: string | null;
  subdomain: string;
  logo_url?: string | null;
  logo_drive_file_id?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  is_active: boolean;
  enabled_modules?: EnabledModules | null;
  deletion_requested?: boolean;
  deletion_requested_at?: string | null;
  created_at?: string;
}

export interface AdminUser {
  id: string;
  username: string;
  email?: string | null;
  role: string;
  school_id: string;
  school_name?: string | null;
  subdomain?: string | null;
  created_at?: string;
}

export interface SchoolRequest {
  id: string;
  requested_by?: string | null;
  requester_username?: string | null;
  requester_email?: string | null;
  school_name: string;
  school_name_en?: string | null;
  subdomain: string;
  logo_url?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  requested_modules?: EnabledModules | null;
  reason?: string | null;
  status: "pending" | "approved" | "denied";
  review_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
}

export type ConsoleSection = "overview" | "schools" | "requests" | "admins";
export type ConsoleNavKey = ConsoleSection | "profile";

export const MODULE_DEFINITIONS: {
  key: keyof EnabledModules;
  shortLabel: string;
  label: string;
  desc: string;
}[] = [
  { key: "news", shortLabel: "ข่าว", label: "ข่าวสารประชาสัมพันธ์", desc: "ประกาศและข่าวสารกิจกรรมของโรงเรียน" },
  { key: "duty", shortLabel: "เวร", label: "เวรครูและแม่ครัว", desc: "ตารางเวรปฏิบัติหน้าที่ประจำสัปดาห์" },
  { key: "attendance", shortLabel: "เช็คชื่อ", label: "เช็คชื่อเข้าเรียน", desc: "ระบบบันทึกเวลาและการเข้าแถวของนักเรียน" },
  { key: "evaluations", shortLabel: "ประเมิน", label: "ประเมินคุณลักษณะ", desc: "การประเมินพฤติกรรมและคุณลักษณะอันพึงประสงค์" },
  { key: "correspondence", shortLabel: "สารบรรณ", label: "หนังสือราชการ", desc: "ระบบสารบรรณและหนังสือรับ-ส่งภายใน" },
  { key: "grades", shortLabel: "เกรด", label: "คะแนน เกรด & อันดับ", desc: "บันทึกผลการเรียนและการจัดอันดับ" },
  { key: "schedule", shortLabel: "ตาราง", label: "ตารางเรียน & คาบสอน", desc: "ตารางสอนครูและตารางเรียนประจำห้อง" },
];

export const DEFAULT_ENABLED_MODULES: EnabledModules = {
  news: true,
  duty: true,
  attendance: true,
  evaluations: true,
  correspondence: true,
  grades: true,
  schedule: true,
};

export function countEnabledModules(modules?: EnabledModules | null): number {
  return MODULE_DEFINITIONS.filter((m) => modules?.[m.key] !== false).length;
}
