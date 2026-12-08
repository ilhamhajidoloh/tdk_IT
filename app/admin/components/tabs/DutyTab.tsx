"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  Megaphone,
  Users,
  UtensilsCrossed,
  SlidersHorizontal,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  Printer,
  Calendar,
  Clock,
  CheckSquare,
  X,
} from "lucide-react";
import SectionHeader from "../SectionHeader";
import { formatThaiDate } from "../../../lib/format";
import { buildCookSchedule } from "../../../lib/duty";
import PermissionGate from "@/app/components/PermissionGate";

interface DutyTabProps {
  token: string | null;
  enabledNews?: boolean;
  enabledDuty?: boolean;
}

interface NewsItem {
  id: string;
  title: string;
  content: string;
  is_published: boolean;
  expires_at: string | null;
  created_at: string;
  target_audience: 'all' | 'admin' | 'teacher' | 'student';
}

interface TeacherOption {
  id: string;
  username: string;
}

interface TeacherGroup {
  id: string;
  name: string;
  order_no: number;
  members: TeacherOption[];
}

interface CookItem {
  id: string;
  name: string;
}

interface CookGroup {
  id: string;
  name: string;
  order_no: number;
  members: CookItem[];
}

interface DutySettingsData {
  teacher_anchor_date: string;
  cook_anchor_date: string;
  teacher_anchor_offset?: number;
  cook_anchor_offset?: number;
}

interface HolidayItem {
  id: string;
  date: string;
  reason: string;
  is_published: boolean;
  created_at: string;
  applies_to?: 'all' | 'teachers' | 'cooks';
}

type DutySubTab = "news" | "teachers" | "cooks" | "settings";

const SUB_TABS: {
  key: DutySubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "news", label: "ข่าวสาร", icon: Megaphone },
  { key: "teachers", label: "เวรครู", icon: Users },
  { key: "cooks", label: "เวรแม่ครัว", icon: UtensilsCrossed },
  { key: "settings", label: "ตั้งค่าหมุนเวร", icon: SlidersHorizontal },
];

const inputClass =
  "w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm";
const labelClass = "block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider";
const swalPopupClasses = {
  popup: "rounded-3xl border border-border/50 p-8 shadow-xl bg-card max-w-md w-full",
  title: "text-2xl font-extrabold text-foreground mb-4",
  confirmButton: "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md text-sm cursor-pointer mr-3",
  cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer",
};

function toDateTimeLocalValue(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function isNewsExpired(expiresAt?: string | null): boolean {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= Date.now());
}

function Chips({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="text-xs text-subtle-foreground">ยังไม่มีสมาชิก</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((n) => (
        <span key={n} className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
          {n}
        </span>
      ))}
    </div>
  );
}

export default function DutyTab({ token, enabledNews = true, enabledDuty = true }: DutyTabProps) {
  const visibleSubTabs = SUB_TABS.filter((st) => {
    if (st.key === "news" && !enabledNews) return false;
    if ((st.key === "teachers" || st.key === "cooks" || st.key === "settings") && !enabledDuty) return false;
    return true;
  });

  const [subTab, setSubTab] = useState<DutySubTab>(() => {
    if (enabledNews) return "news";
    if (enabledDuty) return "teachers";
    return "news";
  });

  const activeSubTab: DutySubTab = visibleSubTabs.some((t) => t.key === subTab)
    ? subTab
    : visibleSubTabs[0]?.key ?? "news";

  const [newsFilter, setNewsFilter] = useState<"all" | "published" | "draft" | "expired">("all");

  const [news, setNews] = useState<NewsItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teacherGroups, setTeacherGroups] = useState<TeacherGroup[]>([]);
  const [cooks, setCooks] = useState<CookItem[]>([]);
  const [cookGroups, setCookGroups] = useState<CookGroup[]>([]);
  const [dutySettings, setDutySettings] = useState<DutySettingsData | null>(null);
  const [scheduleDays, setScheduleDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [loading, setLoading] = useState(true);

  // States for bulk deleting cooks
  const [isMultiDeleteMode, setIsMultiDeleteMode] = useState(false);
  const [selectedCookIds, setSelectedCookIds] = useState<Set<string>>(new Set());

  const authHeaders = (): HeadersInit => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  });

  const fetchAllData = async () => {
    if (!token) return;
    try {
      const [newsRes, teachersRes, teacherGroupsRes, cooksRes, cookGroupsRes, dutySettingsRes, holidaysRes, settingsRes] = await Promise.all([
        fetch("/api/news", { headers: authHeaders() }),
        fetch("/api/public/teachers"),
        fetch("/api/teacher-duty-groups", { headers: authHeaders() }),
        fetch("/api/cooks", { headers: authHeaders() }),
        fetch("/api/cook-duty-groups", { headers: authHeaders() }),
        fetch("/api/duty-settings", { headers: authHeaders() }),
        fetch("/api/holidays", { headers: authHeaders() }),
        fetch("/api/settings", { headers: authHeaders() }),
      ]);
      if (newsRes.ok) setNews(await newsRes.json());
      if (teachersRes.ok) setTeachers(await teachersRes.json());
      if (teacherGroupsRes.ok) setTeacherGroups(await teacherGroupsRes.json());
      if (cooksRes.ok) setCooks(await cooksRes.json());
      if (cookGroupsRes.ok) setCookGroups(await cookGroupsRes.json());
      if (dutySettingsRes.ok) setDutySettings(await dutySettingsRes.json());
      if (holidaysRes.ok) setHolidays(await holidaysRes.json());
      if (settingsRes.ok) {
        const settingsList = (await settingsRes.json()) as {
          is_active?: boolean;
          schedule_days?: number[];
        }[];
        const activeSetting = settingsList.find((s) => s.is_active);
        if (activeSetting && Array.isArray(activeSetting.schedule_days)) {
          setScheduleDays(activeSetting.schedule_days);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const loadAll = async () => {
    if (!token) return;
    setLoading(true);
    await fetchAllData();
  };

  // ---------- Cook Schedule Print ----------
  const printCookSchedule = (mode: "weekly" | "monthly") => {
    if (!dutySettings || cookGroups.length === 0) return;

    const anchorOffset = dutySettings.cook_anchor_offset ?? 0;
    const sortedGroups = [...cookGroups].sort((a, b) => a.order_no - b.order_no);
    const holidayDates = new Set(
      holidays
        .filter((h) => h.applies_to === "all" || h.applies_to === "cooks")
        .map((h) => h.date)
    );

    const today = new Date();
    let startDate: Date;
    let endDate: Date;

    if (mode === "weekly") {
      const dayOfWeek = today.getDay();
      const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      startDate = new Date(today);
      startDate.setDate(today.getDate() + mondayOffset);
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 6);
    } else {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
      endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    }

    const toLocalYYYYMMDD = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    const startDateStr = toLocalYYYYMMDD(startDate);
    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const cookEntries = buildCookSchedule(
      dutySettings.cook_anchor_date,
      sortedGroups,
      scheduleDays,
      startDateStr,
      totalDays,
      Array.from(holidayDates),
      anchorOffset
    );

    const days: { date: Date; label: string; group: CookGroup | null }[] = [];
    const current = new Date(startDate);
    while (current <= endDate) {
      const dateStr = toLocalYYYYMMDD(current);
      const isHoliday = holidayDates.has(dateStr);
      const dayOfWeek = current.getDay();

      let group: CookGroup | null = null;
      if (!isHoliday && scheduleDays.includes(dayOfWeek)) {
        const entry = cookEntries.find((e) => e.date === dateStr);
        if (entry) {
          group = entry.item;
        }
      }

      const dayLabels = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
      days.push({
        date: new Date(current),
        label: `${dayLabels[dayOfWeek]} ${current.getDate()}/${current.getMonth() + 1}`,
        group,
      });
      current.setDate(current.getDate() + 1);
    }

    const rows = days
      .map(
        (d) => `
        <tr>
          <td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600;">${d.label}</td>
          <td style="padding:8px 12px;border:1px solid #e5e7eb;">
            ${
              d.group
                ? `<span style="background:var(--primary-soft);color:var(--primary);padding:4px 12px;border-radius:9999px;font-size:13px;font-weight:700;">${d.group.name}</span>
                   <div style="margin-top:4px;font-size:12px;color:var(--muted-foreground);">${d.group.members.map((m) => m.name).join(", ")}</div>`
                : `<span style="color:#ef4444;font-weight:600;">วันหยุด</span>`
            }
          </td>
        </tr>`
      )
      .join("");

    const title = mode === "weekly"
      ? `ตารางเวรแม่ครัวประจำสัปดาห์ (${startDate.getDate()}/${startDate.getMonth() + 1}/${startDate.getFullYear()} - ${endDate.getDate()}/${endDate.getMonth() + 1}/${endDate.getFullYear()})`
      : `ตารางเวรแม่ครัวประจำเดือน ${startDate.getMonth() + 1}/${startDate.getFullYear()}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${title}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Sans+Arabic:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Amiri', 'Cairo', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Inter', 'Sarabun', 'Segoe UI', sans-serif; padding: 40px; color: #1f2937; }
          h1 { font-size: 20px; font-weight: 800; text-align: center; margin-bottom: 4px; }
          h2 { font-size: 14px; font-weight: 600; text-align: center; color: #6b7280; margin-bottom: 24px; }
          table { width: 100%; border-collapse: collapse; }
          th { background: #f3f4f6; padding: 10px 12px; text-align: left; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; border: 1px solid #e5e7eb; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <h2>โรงเรียน — ปีการศึกษา ${dutySettings ? "" : ""}</h2>
        <table>
          <thead>
            <tr>
              <th style="width:200px;">วัน</th>
              <th>กลุ่มเวรแม่ครัว / รายชื่อ</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>`;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    }
  };

  useEffect(() => {
    void fetchAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ---------- News ----------
  const openNewsForm = async (existing?: NewsItem) => {
    const { value } = await Swal.fire({
      title: existing ? "แก้ไขข่าวประชาสัมพันธ์" : "เพิ่มข่าวประชาสัมพันธ์",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label class="${labelClass}">หัวข้อข่าว <span class="text-red-500">*</span></label>
            <input id="swal-title" class="${inputClass}" value="${existing?.title ?? ""}">
          </div>
          <div>
            <label class="${labelClass}">รายละเอียด <span class="text-red-500">*</span></label>
            <textarea id="swal-content" rows="5" class="${inputClass}">${existing?.content ?? ""}</textarea>
          </div>
          <div>
            <label class="${labelClass}">กลุ่มเป้าหมาย <span class="text-red-500">*</span></label>
            <select id="swal-target-audience" class="${inputClass}">
              <option value="all" ${!existing || existing.target_audience === 'all' ? 'selected' : ''}>ทุกคน (ผู้ดูแลระบบ, ครู, นักเรียน)</option>
              <option value="admin" ${existing?.target_audience === 'admin' ? 'selected' : ''}>ผู้ดูแลระบบเท่านั้น</option>
              <option value="teacher" ${existing?.target_audience === 'teacher' ? 'selected' : ''}>ครูเท่านั้น</option>
              <option value="student" ${existing?.target_audience === 'student' ? 'selected' : ''}>นักเรียนเท่านั้น</option>
            </select>
          </div>
          <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input type="checkbox" id="swal-published" class="w-4 h-4" ${existing?.is_published !== false ? "checked" : ""}>
            เผยแพร่บนหน้าแรกทันที
          </label>
          <div>
            <label class="${labelClass}">วัน–เวลาหมดอายุ <span class="normal-case font-medium">(ไม่บังคับ)</span></label>
            <input id="swal-expires-at" type="datetime-local" class="${inputClass}" value="${toDateTimeLocalValue(existing?.expires_at)}">
            <p class="text-xs text-muted-foreground mt-1.5">เมื่อถึงเวลานี้ ข่าวจะไม่แสดงบนหน้าหลัก แต่ยังจัดการได้ที่นี่</p>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
      preConfirm: () => {
        const title = (document.getElementById("swal-title") as HTMLInputElement).value.trim();
        const content = (document.getElementById("swal-content") as HTMLTextAreaElement).value.trim();
        const targetAudience = (document.getElementById("swal-target-audience") as HTMLSelectElement).value;
        const isPublished = (document.getElementById("swal-published") as HTMLInputElement).checked;
        const expiresAt = (document.getElementById("swal-expires-at") as HTMLInputElement).value;
        if (!title || !content) {
          Swal.showValidationMessage("กรุณากรอกหัวข้อและรายละเอียดข่าว");
          return null;
        }
        return { title, content, targetAudience, isPublished, expiresAt };
      },
    });

    if (!value) return;
    const url = existing ? `/api/news/${existing.id}` : "/api/news";
    const res = await fetch(url, {
      method: existing ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        title: value.title,
        content: value.content,
        target_audience: value.targetAudience,
        is_published: value.isPublished,
        // datetime-local has no timezone. Convert it in the browser so the
        // selected local time is persisted as an unambiguous instant.
        expires_at: value.expiresAt ? new Date(value.expiresAt).toISOString() : null,
      }),
    });
    if (res.ok) {
      Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
      loadAll();
    } else {
      Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  };

  const handleDeleteNews = async (item: NewsItem) => {
    const confirm = await Swal.fire({
      title: `ลบข่าว "${item.title}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/news/${item.id}`, { method: "DELETE", headers: authHeaders() });
    if (res.ok) loadAll();
  };

  // ---------- Teacher duty groups ----------
  const openTeacherGroupForm = async (existing?: TeacherGroup) => {
    const selectedIds = new Set(existing?.members.map((m) => m.id) ?? []);
    const otherGroupByTeacherId = new Map<string, string>();
    teacherGroups.forEach((g) => {
      if (g.id === existing?.id) return;
      g.members.forEach((m) => otherGroupByTeacherId.set(m.id, g.name));
    });
    const { value } = await Swal.fire({
      title: existing ? "แก้ไขกลุ่มเวรครู" : "เพิ่มกลุ่มเวรครู",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label class="${labelClass}">ชื่อกลุ่ม <span class="text-red-500">*</span></label>
            <input id="swal-name" class="${inputClass}" value="${existing?.name ?? ""}" placeholder="เช่น กลุ่ม 1">
          </div>
          <div>
            <label class="${labelClass}">ลำดับการหมุนเวร (เริ่มที่ 0)</label>
            <p class="text-[11px] text-subtle-foreground mb-1.5">แต่ละกลุ่มขึ้นเวร 1 สัปดาห์การเรียน (นับเฉพาะวันเปิดเรียนจริง) แล้วหมุนไปกลุ่มถัดไป</p>
            <input id="swal-order" type="number" min="0" class="${inputClass}" value="${existing?.order_no ?? teacherGroupsNextOrder()}">
          </div>
          <div>
            <label class="${labelClass}">สมาชิกครูในกลุ่ม</label>
            <p class="text-[11px] text-subtle-foreground mb-2">ครู 1 คนอยู่ได้เพียง 1 กลุ่ม ครูที่อยู่กลุ่มอื่นแล้วจะเลือกไม่ได้ ต้องนำออกจากกลุ่มเดิมก่อน</p>
            <div class="max-h-48 overflow-y-auto space-y-1.5 border border-border rounded-xl p-3">
              ${teachers.length === 0 ? '<p class="text-xs text-subtle-foreground">ไม่มีรายชื่อครูในระบบ</p>' : teachers.map((t) => `
                <label class="flex items-center gap-2 text-sm ${otherGroupByTeacherId.has(t.id) ? "text-subtle-foreground cursor-not-allowed" : "text-foreground cursor-pointer"}">
                  <input type="checkbox" value="${t.id}" class="swal-teacher-checkbox w-4 h-4" ${selectedIds.has(t.id) ? "checked" : ""} ${otherGroupByTeacherId.has(t.id) ? "disabled" : ""}>
                  ${t.username}
                  ${otherGroupByTeacherId.has(t.id) ? `<span class="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">(อยู่ในกลุ่ม ${otherGroupByTeacherId.get(t.id)})</span>` : ""}
                </label>
              `).join("")}
            </div>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
      preConfirm: () => {
        const name = (document.getElementById("swal-name") as HTMLInputElement).value.trim();
        const order = Number((document.getElementById("swal-order") as HTMLInputElement).value);
        const teacherIds = Array.from(document.querySelectorAll(".swal-teacher-checkbox:checked")).map(
          (cb) => (cb as HTMLInputElement).value
        );
        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อกลุ่ม");
          return null;
        }
        return { name, order, teacherIds };
      },
    });

    if (!value) return;
    const url = existing ? `/api/teacher-duty-groups/${existing.id}` : "/api/teacher-duty-groups";
    const res = await fetch(url, {
      method: existing ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name: value.name, order_no: value.order, teacher_ids: value.teacherIds }),
    });
    if (res.ok) {
      Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
      loadAll();
    } else {
      Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  };

  const teacherGroupsNextOrder = () => teacherGroups.length;

  const handleDeleteTeacherGroup = async (group: TeacherGroup) => {
    const confirm = await Swal.fire({
      title: `ลบกลุ่ม "${group.name}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/teacher-duty-groups/${group.id}`, { method: "DELETE", headers: authHeaders() });
    if (res.ok) loadAll();
  };

  // ---------- Cooks (master data) ----------
  const openCookForm = async (existing?: CookItem) => {
    const { value: name } = await Swal.fire({
      title: existing ? "แก้ไขชื่อแม่ครัว" : "เพิ่มแม่ครัว",
      input: "text",
      inputValue: existing?.name ?? "",
      inputLabel: "ชื่อ-นามสกุล",
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
      inputValidator: (v) => (!v?.trim() ? "กรุณากรอกชื่อ" : undefined),
    });
    if (!name) return;
    const url = existing ? `/api/cooks/${existing.id}` : "/api/cooks";
    const res = await fetch(url, {
      method: existing ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
      loadAll();
    } else {
      Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  };

  const handleDeleteCook = async (cook: CookItem) => {
    const confirm = await Swal.fire({
      title: `ลบ "${cook.name}" ออกจากรายชื่อแม่ครัว?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/cooks/${cook.id}`, { method: "DELETE", headers: authHeaders() });
    if (res.ok) loadAll();
  };

  // ---------- Bulk delete handlers ----------
  const handleBulkDeleteCooks = async () => {
    if (selectedCookIds.size === 0) return;
    const confirm = await Swal.fire({
      title: `ลบแม่ครัว ${selectedCookIds.size} คน?`,
      text: "รายชื่อที่เลือกจะถูกลบออกจากระบบและกลุ่มเวรทั้งหมดอย่างถาวร",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบทั้งหมด",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
      customClass: swalPopupClasses,
      buttonsStyling: false,
    });
    if (!confirm.isConfirmed) return;

    Swal.fire({
      title: "กำลังลบข้อมูล...",
      text: "โปรดรอสักครู่ ระบบกำลังลบรายชื่อแม่ครัวที่เลือก",
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const idsToDelete = Array.from(selectedCookIds);
      for (const id of idsToDelete) {
        await fetch(`/api/cooks/${id}`, { method: "DELETE", headers: authHeaders() });
      }
      Swal.fire({
        icon: "success",
        title: "ลบรายชื่อสำเร็จ",
        timer: 1200,
        showConfirmButton: false
      });
      setSelectedCookIds(new Set());
      setIsMultiDeleteMode(false);
      loadAll();
    } catch (err) {
      console.error(err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถลบข้อมูลได้ทั้งหมด", "error");
      loadAll();
    }
  };

  const toggleSelectCook = (id: string) => {
    const next = new Set(selectedCookIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedCookIds(next);
  };

  const toggleSelectAllCooks = () => {
    if (selectedCookIds.size === cooks.length) {
      setSelectedCookIds(new Set());
    } else {
      setSelectedCookIds(new Set(cooks.map(c => c.id)));
    }
  };

  // ---------- Import Cooks from file with Groups ----------
  const importFileRef = useRef<HTMLInputElement>(null);

  interface ImportRow {
    name: string;
    groupName?: string;
  }

  const handleImportCooks = async (file: File) => {
    const text = await file.text();
    const rows: ImportRow[] = [];

    const parseLine = (line: string, isCsv: boolean): ImportRow | null => {
      const parts = isCsv
        ? line.split(",").map(c => c.replace(/^"|"$/g, "").trim())
        : line.split(",").map(p => p.trim());
      
      const name = parts[0];
      if (!name) return null;
      
      const groupName = parts[1] || undefined;
      return { name, groupName };
    };

    if (file.name.endsWith(".csv")) {
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let startIdx = 0;
      if (lines.length > 0) {
        const firstRowParts = lines[0].split(",").map(c => c.replace(/^"|"$/g, "").trim().toLowerCase());
        const headerKeywords = ["ชื่อ", "name", "ชื่อ-นามสกุล", "fullname", "full_name"];
        if (headerKeywords.some(k => firstRowParts[0]?.includes(k))) {
          startIdx = 1;
        }
      }
      for (let i = startIdx; i < lines.length; i++) {
        const parsed = parseLine(lines[i], true);
        if (parsed) rows.push(parsed);
      }
    } else {
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const parsed = parseLine(line, false);
        if (parsed) rows.push(parsed);
      }
    }

    if (rows.length === 0) {
      Swal.fire("ไม่พบข้อมูล", "ไม่พบรายชื่อในไฟล์ที่เลือก", "warning");
      return;
    }

    const existingNames = new Set(cooks.map((c) => c.name.trim()));
    const newRows = rows.filter((r) => !existingNames.has(r.name));
    const dupRows = rows.filter((r) => existingNames.has(r.name));

    const previewHtml = `
      <div class="text-left space-y-3 mt-2">
        <div>
          <p class="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">รายชื่อที่จะเพิ่ม (${newRows.length} คน)</p>
          <div class="max-h-40 overflow-y-auto border border-border rounded-xl p-2.5 space-y-1.5 bg-card">
            ${newRows.length === 0
              ? '<p class="text-xs text-subtle-foreground">ไม่มีรายชื่อใหม่</p>'
              : newRows.map((r) => `
                <div class="flex items-center justify-between text-sm">
                  <span class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0 inline-block"></span>${r.name}</span>
                  ${r.groupName ? `<span class="text-[10px] bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-500/30">กลุ่ม: ${r.groupName}</span>` : ""}
                </div>
              `).join("")}
          </div>
        </div>
        ${dupRows.length > 0 ? `
        <div>
          <p class="text-xs font-bold text-amber-600 uppercase tracking-wider mb-1.5">ข้ามเพราะมีอยู่แล้ว (${dupRows.length} คน)</p>
          <div class="max-h-24 overflow-y-auto border border-amber-200 dark:border-amber-500/30 rounded-xl p-2.5 space-y-1 bg-amber-50 dark:bg-amber-500/10">
            ${dupRows.map((r) => `<div class="text-xs text-amber-700 dark:text-amber-400">${r.name}</div>`).join("")}
          </div>
        </div>` : ""}
      </div>
    `;

    const { isConfirmed } = await Swal.fire({
      title: `นำเข้าจากไฟล์`,
      html: previewHtml,
      icon: newRows.length === 0 ? "info" : "question",
      showCancelButton: true,
      confirmButtonText: newRows.length === 0 ? "ตกลง" : `เพิ่ม ${newRows.length} คน`,
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
    });

    if (!isConfirmed || newRows.length === 0) return;

    Swal.fire({
      title: "กำลังนำเข้าข้อมูล...",
      text: "โปรดรอสักครู่ ระบบกำลังบันทึกรายชื่อแม่ครัวและจัดกลุ่มเวร",
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const cookNameToIdMap: Record<string, string> = {};
      cooks.forEach(c => {
        cookNameToIdMap[c.name.trim()] = c.id;
      });

      for (const row of newRows) {
        const res = await fetch("/api/cooks", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ name: row.name }),
        });
        if (res.ok) {
          const newCook = await res.json();
          cookNameToIdMap[row.name] = newCook.id;
        }
      }

      const cooksByGroupName: Record<string, string[]> = {};
      newRows.forEach(r => {
        if (r.groupName) {
          const id = cookNameToIdMap[r.name];
          if (id) {
            if (!cooksByGroupName[r.groupName]) {
              cooksByGroupName[r.groupName] = [];
            }
            cooksByGroupName[r.groupName].push(id);
          }
        }
      });

      const groupNamesToProcess = Object.keys(cooksByGroupName);
      for (const gName of groupNamesToProcess) {
        const newCookIdsForGroup = cooksByGroupName[gName];
        const existingGroup = cookGroups.find(g => g.name.trim().toLowerCase() === gName.trim().toLowerCase());
        
        if (existingGroup) {
          const existingMemberIds = existingGroup.members.map(m => m.id);
          const mergedCookIds = Array.from(new Set([...existingMemberIds, ...newCookIdsForGroup]));
          
          await fetch(`/api/cook-duty-groups/${existingGroup.id}`, {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify({
              name: existingGroup.name,
              order_no: existingGroup.order_no,
              cook_ids: mergedCookIds
            })
          });
        } else {
          const nextOrder = cookGroups.length;
          await fetch("/api/cook-duty-groups", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({
              name: gName,
              order_no: nextOrder,
              cook_ids: newCookIdsForGroup
            })
          });
        }
      }

      Swal.fire({
        icon: "success",
        title: "นำเข้าสำเร็จ",
        text: `นำเข้าและจัดกลุ่มเรียบร้อยแล้ว`,
        timer: 1800,
        showConfirmButton: false,
      });
      loadAll();
    } catch (err) {
      console.error(err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถนำเข้าข้อมูลได้สมบูรณ์ในบางส่วน", "error");
      loadAll();
    }
  };

  const downloadTemplate = (type: "name" | "name-group", format: "txt" | "csv") => {
    let content = "";
    let filename = "";
    if (type === "name") {
      if (format === "txt") {
        content = "แม่ครัว คนที่หนึ่ง\nแม่ครัว คนที่สอง\nแม่ครัว คนที่สาม\n";
        filename = "template_cook_names.txt";
      } else {
        content = "ชื่อ-นามสกุล\nแม่ครัว คนที่หนึ่ง\nแม่ครัว คนที่สอง\nแม่ครัว คนที่สาม\n";
        filename = "template_cook_names.csv";
      }
    } else {
      if (format === "txt") {
        content = "แม่ครัว คนที่หนึ่ง, กลุ่ม 1\nแม่ครัว คนที่สอง, กลุ่ม 1\nแม่ครัว คนที่สาม, กลุ่ม 2\n";
        filename = "template_cook_names_and_groups.txt";
      } else {
        content = "ชื่อ-นามสกุล,กลุ่ม\nแม่ครัว คนที่หนึ่ง,กลุ่ม 1\nแม่ครัว คนที่สอง,กลุ่ม 1\nแม่ครัว คนที่สาม,กลุ่ม 2\n";
        filename = "template_cook_names_and_groups.csv";
      }
    }
    const blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ---------- Cook duty groups ----------
  const openCookGroupForm = async (existing?: CookGroup) => {
    const selectedIds = new Set(existing?.members.map((m) => m.id) ?? []);
    const otherGroupByCookId = new Map<string, string>();
    cookGroups.forEach((g) => {
      if (g.id === existing?.id) return;
      g.members.forEach((m) => otherGroupByCookId.set(m.id, g.name));
    });
    const { value } = await Swal.fire({
      title: existing ? "แก้ไขกลุ่มเวรแม่ครัว" : "เพิ่มกลุ่มเวรแม่ครัว",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label class="${labelClass}">ชื่อกลุ่ม <span class="text-red-500">*</span></label>
            <input id="swal-name" class="${inputClass}" value="${existing?.name ?? ""}" placeholder="เช่น กลุ่ม 1">
          </div>
          <div>
            <label class="${labelClass}">ลำดับการหมุนเวร (เริ่มที่ 0)</label>
            <p class="text-[11px] text-subtle-foreground mb-1.5">แต่ละกลุ่มขึ้นเวรทั้งกลุ่มพร้อมกัน 1 วันเปิดเรียน แล้วหมุนไปกลุ่มถัดไปในวันเปิดเรียนถัดไป</p>
            <input id="swal-order" type="number" min="0" class="${inputClass}" value="${existing?.order_no ?? cookGroups.length}">
          </div>
          <div>
            <label class="${labelClass}">สมาชิกแม่ครัวในกลุ่ม</label>
            <p class="text-[11px] text-subtle-foreground mb-2">แม่ครัว 1 คนอยู่ได้เพียง 1 กลุ่ม คนที่อยู่กลุ่มอื่นแล้วจะเลือกไม่ได้ ต้องนำออกจากกลุ่มเดิมก่อน</p>
            <div class="max-h-48 overflow-y-auto space-y-1.5 border border-border rounded-xl p-3">
              ${cooks.length === 0 ? '<p class="text-xs text-subtle-foreground">ยังไม่มีรายชื่อแม่ครัว</p>' : cooks.map((c) => `
                <label class="flex items-center gap-2 text-sm ${otherGroupByCookId.has(c.id) ? "text-subtle-foreground cursor-not-allowed" : "text-foreground cursor-pointer"}">
                  <input type="checkbox" value="${c.id}" class="swal-cook-checkbox w-4 h-4" ${selectedIds.has(c.id) ? "checked" : ""} ${otherGroupByCookId.has(c.id) ? "disabled" : ""}>
                  ${c.name}
                  ${otherGroupByCookId.has(c.id) ? `<span class="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">(อยู่ในกลุ่ม ${otherGroupByCookId.get(c.id)})</span>` : ""}
                </label>
              `).join("")}
            </div>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
      preConfirm: () => {
        const name = (document.getElementById("swal-name") as HTMLInputElement).value.trim();
        const order = Number((document.getElementById("swal-order") as HTMLInputElement).value);
        const cookIds = Array.from(document.querySelectorAll(".swal-cook-checkbox:checked")).map(
          (cb) => (cb as HTMLInputElement).value
        );
        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อกลุ่ม");
          return null;
        }
        return { name, order, cookIds };
      },
    });

    if (!value) return;
    const url = existing ? `/api/cook-duty-groups/${existing.id}` : "/api/cook-duty-groups";
    const res = await fetch(url, {
      method: existing ? "PUT" : "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name: value.name, order_no: value.order, cook_ids: value.cookIds }),
    });
    if (res.ok) {
      Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
      loadAll();
    } else {
      Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  };

  const handleDeleteCookGroup = async (group: CookGroup) => {
    const confirm = await Swal.fire({
      title: `ลบกลุ่ม "${group.name}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/cook-duty-groups/${group.id}`, { method: "DELETE", headers: authHeaders() });
    if (res.ok) loadAll();
  };

  // ---------- Open Template Modal ----------
  const openTemplateModal = () => {
    Swal.fire({
      title: "ดาวน์โหลดเทมเพลตนำเข้า",
      html: `
        <div class="space-y-4 text-left mt-4 text-sm">
          <p class="font-bold text-muted-foreground mb-1.5 text-xs uppercase tracking-wider">📋 แบบที่ 1: เฉพาะรายชื่อ</p>
          <div class="grid grid-cols-2 gap-2">
            <button id="btn-tmpl-name-txt" class="w-full bg-card hover:bg-muted py-2.5 px-3 text-xs text-foreground font-bold rounded-xl transition-all cursor-pointer border border-border">📄 ข้อความ (.txt)</button>
            <button id="btn-tmpl-name-csv" class="w-full bg-card hover:bg-muted py-2.5 px-3 text-xs text-foreground font-bold rounded-xl transition-all cursor-pointer border border-border">📊 ตาราง (.csv)</button>
          </div>
          <p class="font-bold text-muted-foreground mb-1.5 text-xs uppercase tracking-wider pt-3 border-t border-border mt-3">👥 แบบที่ 2: รายชื่อพร้อมจัดกลุ่ม (ชื่อ, กลุ่ม)</p>
          <div class="grid grid-cols-2 gap-2">
            <button id="btn-tmpl-group-txt" class="w-full bg-card hover:bg-muted py-2.5 px-3 text-xs text-foreground font-bold rounded-xl transition-all cursor-pointer border border-border">📄 ข้อความ (.txt)</button>
            <button id="btn-tmpl-group-csv" class="w-full bg-card hover:bg-muted py-2.5 px-3 text-xs text-foreground font-bold rounded-xl transition-all cursor-pointer border border-border">📊 ตาราง (.csv)</button>
          </div>
        </div>
      `,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: "ปิด",
      customClass: swalPopupClasses,
      didOpen: () => {
        document.getElementById("btn-tmpl-name-txt")?.addEventListener("click", () => {
          downloadTemplate("name", "txt");
          Swal.close();
        });
        document.getElementById("btn-tmpl-name-csv")?.addEventListener("click", () => {
          downloadTemplate("name", "csv");
          Swal.close();
        });
        document.getElementById("btn-tmpl-group-txt")?.addEventListener("click", () => {
          downloadTemplate("name-group", "txt");
          Swal.close();
        });
        document.getElementById("btn-tmpl-group-csv")?.addEventListener("click", () => {
          downloadTemplate("name-group", "csv");
          Swal.close();
        });
      }
    });
  };

  // ---------- Duty rotation settings ----------
  const openDutySettingsForm = async () => {
    const { value } = await Swal.fire({
      title: "ตั้งค่าจุดเริ่มต้นการหมุนเวร",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div class="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-xs text-indigo-700 dark:text-indigo-300 font-semibold mb-2">
            📌 สามารถกำหนดได้ว่า ณ วันที่ตั้งต้น (Anchor Date) ให้ระบบเริ่มรันเวรด้วยกลุ่มลำดับที่เท่าใด (เช่น สำหรับสัปดาห์แรกของการเปิดใช้เว็บ)
          </div>
          <div>
            <label class="${labelClass}">วันเริ่มต้นของกลุ่มเวรครู</label>
            <input id="swal-teacher-anchor" type="date" class="${inputClass}" value="${dutySettings?.teacher_anchor_date ?? ""}">
          </div>
          <div>
            <label class="${labelClass}">กลุ่มเวรครูเริ่มต้น (ระบุลำดับ เช่น 3)</label>
            <input id="swal-teacher-offset" type="number" min="0" class="${inputClass}" value="${dutySettings?.teacher_anchor_offset ?? 0}">
          </div>
          <div class="border-t border-border pt-3">
            <label class="${labelClass}">วันเริ่มต้นของกลุ่มเวรแม่ครัว</label>
            <input id="swal-cook-anchor" type="date" class="${inputClass}" value="${dutySettings?.cook_anchor_date ?? ""}">
          </div>
          <div>
            <label class="${labelClass}">กลุ่มเวรแม่ครัวเริ่มต้น (ระบุลำดับ เช่น 7)</label>
            <input id="swal-cook-offset" type="number" min="0" class="${inputClass}" value="${dutySettings?.cook_anchor_offset ?? 0}">
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: swalPopupClasses,
      preConfirm: () => {
        const teacherAnchor = (document.getElementById("swal-teacher-anchor") as HTMLInputElement).value;
        const teacherOffset = Number((document.getElementById("swal-teacher-offset") as HTMLInputElement).value || 0);
        const cookAnchor = (document.getElementById("swal-cook-anchor") as HTMLInputElement).value;
        const cookOffset = Number((document.getElementById("swal-cook-offset") as HTMLInputElement).value || 0);
        if (!teacherAnchor || !cookAnchor) {
          Swal.showValidationMessage("กรุณาเลือกวันที่ให้ครบถ้วน");
          return null;
        }
        return { teacherAnchor, teacherOffset, cookAnchor, cookOffset };
      },
    });

    if (!value) return;
    const res = await fetch("/api/duty-settings", {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ 
        teacher_anchor_date: value.teacherAnchor, 
        teacher_anchor_offset: value.teacherOffset,
        cook_anchor_date: value.cookAnchor,
        cook_anchor_offset: value.cookOffset
      }),
    });
    if (res.ok) {
      Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
      loadAll();
    } else {
      Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  };

  const filteredNews = useMemo(() => {
    if (newsFilter === "all") return news;
    if (newsFilter === "expired") return news.filter((n) => isNewsExpired(n.expires_at));
    if (newsFilter === "draft") return news.filter((n) => !n.is_published);
    return news.filter((n) => n.is_published && !isNewsExpired(n.expires_at));
  }, [news, newsFilter]);

  const sortedTeacherGroups = useMemo(
    () => [...teacherGroups].sort((a, b) => a.order_no - b.order_no),
    [teacherGroups]
  );

  const sortedCookGroups = useMemo(
    () => [...cookGroups].sort((a, b) => a.order_no - b.order_no),
    [cookGroups]
  );

  const subTabCounts: Partial<Record<DutySubTab, number>> = {
    news: news.length,
    teachers: teacherGroups.length,
    cooks: cookGroups.length,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in-up">
      <SectionHeader
        icon="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2"
        color="indigo"
        title={
          enabledNews && !enabledDuty
            ? "ข่าวประชาสัมพันธ์"
            : !enabledNews && enabledDuty
            ? "ตารางเวรครู & แม่ครัว"
            : "หน้าแรก & เวรประจำวัน"
        }
        subtitle={
          enabledNews && !enabledDuty
            ? "จัดการข่าวประชาสัมพันธ์และประกาศข่าวสารที่แสดงบนหน้าแรก"
            : !enabledNews && enabledDuty
            ? "จัดการกลุ่มเวรครูและเวรแม่ครัวประจำวัน"
            : "จัดการข่าวประชาสัมพันธ์ เวรครู และเวรแม่ครัวอย่างเป็นระบบ"
        }
      />

      {/* Clean Sub-tab Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-surface-2 border border-border overflow-x-auto scrollbar-none">
        {visibleSubTabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeSubTab === t.key;
          const count = subTabCounts[t.key];

          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border cursor-pointer shrink-0 ${
                isActive
                  ? "bg-card text-indigo-600 dark:text-indigo-300 border-border shadow-xs"
                  : "bg-transparent text-muted-foreground border-transparent hover:text-foreground hover:bg-card/50"
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"
                }`}
              />
              <span>{t.label}</span>
              {count !== undefined && (
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <span className="w-8 h-8 rounded-full border-3 border-indigo-500/20 border-t-indigo-600 animate-spin" />
          <span className="text-xs font-semibold">กำลังโหลดข้อมูล...</span>
        </div>
      ) : (
        <>
          {/* =================================================================
              1. NEWS SUB-TAB
              ================================================================= */}
          {activeSubTab === "news" && (
            <div className="space-y-4">
              {/* Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {(
                    [
                      { key: "all", label: `ทั้งหมด (${news.length})` },
                      {
                        key: "published",
                        label: `เผยแพร่ (${news.filter((n) => n.is_published && !isNewsExpired(n.expires_at)).length})`,
                      },
                      {
                        key: "draft",
                        label: `ฉบับร่าง (${news.filter((n) => !n.is_published).length})`,
                      },
                      {
                        key: "expired",
                        label: `หมดอายุ (${news.filter((n) => isNewsExpired(n.expires_at)).length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setNewsFilter(f.key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border cursor-pointer shrink-0 ${
                        newsFilter === f.key
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <PermissionGate permission="news.create">
                  <button
                    type="button"
                    onClick={() => openNewsForm()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-all border-0 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มข่าว</span>
                  </button>
                </PermissionGate>
              </div>

              {/* News List */}
              {filteredNews.length === 0 ? (
                <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-border bg-surface-2/60 space-y-1">
                  <p className="text-sm font-bold text-muted-foreground">
                    {news.length === 0
                      ? "ยังไม่มีข่าวประชาสัมพันธ์"
                      : "ไม่มีข่าวในหมวดที่เลือก"}
                  </p>
                  <p className="text-xs text-subtle-foreground">
                    ประกาศและข่าวสารทั่วไปที่สร้างจะแสดงบนหน้าแรกตามกลุ่มเป้าหมาย
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredNews.map((n) => {
                    const expired = isNewsExpired(n.expires_at);
                    return (
                      <article
                        key={n.id}
                        className="rounded-2xl border border-border bg-card p-4 sm:p-5 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            {/* Title + Badges */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm sm:text-base font-extrabold text-foreground leading-snug">
                                {n.title}
                              </h3>
                              {n.target_audience === "all" ? (
                                <span className="ui-chip ui-chip-info">ทุกคน</span>
                              ) : n.target_audience === "admin" ? (
                                <span className="ui-chip ui-chip-danger">ผู้ดูแลระบบ</span>
                              ) : n.target_audience === "teacher" ? (
                                <span className="ui-chip ui-chip-primary">ครู</span>
                              ) : (
                                <span className="ui-chip ui-chip-success">นักเรียน</span>
                              )}
                              {n.is_published ? (
                                <span className="ui-chip ui-chip-success">เผยแพร่แล้ว</span>
                              ) : (
                                <span className="ui-chip ui-chip-warning">ฉบับร่าง</span>
                              )}
                              {expired && (
                                <span className="ui-chip ui-chip-warning">หมดอายุแล้ว</span>
                              )}
                            </div>

                            {/* Metadata row */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-subtle-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {formatThaiDate(n.created_at)}
                              </span>
                              {n.expires_at && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5" />
                                  หมดอายุ: {new Date(n.expires_at).toLocaleString("th-TH")}
                                </span>
                              )}
                            </div>

                            {/* Content */}
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line pt-1">
                              {n.content}
                            </p>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
                            <PermissionGate permission="news.edit">
                              <button
                                type="button"
                                onClick={() => openNewsForm(n)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 border-0 cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>แก้ไข</span>
                              </button>
                            </PermissionGate>
                            <PermissionGate permission="news.delete">
                              <button
                                type="button"
                                onClick={() => handleDeleteNews(n)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border-0 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบ</span>
                              </button>
                            </PermissionGate>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              2. TEACHER DUTY GROUPS SUB-TAB
              ================================================================= */}
          {activeSubTab === "teachers" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                    กลุ่มเวรครูประจำสัปดาห์
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    ทั้งหมด {sortedTeacherGroups.length} กลุ่ม • หมุนเวรทีละ 1 สัปดาห์การเรียนตามลำดับ
                  </p>
                </div>

                <PermissionGate permission="duties.create">
                  <button
                    type="button"
                    onClick={() => openTeacherGroupForm()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-all border-0 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มกลุ่มเวรครู</span>
                  </button>
                </PermissionGate>
              </div>

              {sortedTeacherGroups.length === 0 ? (
                <div className="text-center py-12 rounded-2xl border border-dashed border-border bg-surface-2/60">
                  <p className="text-sm font-bold text-muted-foreground">ยังไม่มีกลุ่มเวรครู</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {sortedTeacherGroups.map((g) => (
                    <div
                      key={g.id}
                      className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between gap-3 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-lg bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold shrink-0">
                              #{g.order_no}
                            </span>
                            <h4 className="font-extrabold text-sm text-foreground truncate">
                              {g.name}
                            </h4>
                            <span className="text-[11px] font-semibold text-subtle-foreground shrink-0">
                              ({g.members.length} คน)
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <PermissionGate permission="duties.edit">
                              <button
                                type="button"
                                onClick={() => openTeacherGroupForm(g)}
                                title="แก้ไขกลุ่ม"
                                className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border-0 bg-transparent cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </PermissionGate>
                            <PermissionGate permission="duties.delete">
                              <button
                                type="button"
                                onClick={() => handleDeleteTeacherGroup(g)}
                                title="ลบกลุ่ม"
                                className="p-1.5 rounded-lg text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 border-0 bg-transparent cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </PermissionGate>
                          </div>
                        </div>

                        <Chips items={g.members.map((m) => m.username)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              3. COOK DUTY SUB-TAB
              ================================================================= */}
          {activeSubTab === "cooks" && (
            <div className="space-y-6">
              {/* Hidden file input for import */}
              <input
                ref={importFileRef}
                type="file"
                accept=".txt,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportCooks(file);
                  e.target.value = "";
                }}
              />

              {/* Section A: Cook Master List */}
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                      รายชื่อแม่ครัว ({cooks.length} คน)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      เพิ่มทีละคน หรือนำเข้าจากไฟล์ <code className="bg-muted px-1 rounded">.txt</code> / <code className="bg-muted px-1 rounded">.csv</code>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={openTemplateModal}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-surface-2 hover:bg-muted text-muted-foreground hover:text-foreground border border-border cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>เทมเพลต</span>
                    </button>

                    <PermissionGate permission="duties.create">
                      <button
                        type="button"
                        onClick={() => importFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-surface-2 hover:bg-muted text-foreground border border-border cursor-pointer transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>นำเข้าไฟล์</span>
                      </button>
                    </PermissionGate>

                    {cooks.length > 0 && (
                      <PermissionGate permission="duties.delete">
                        <button
                          type="button"
                          onClick={() => {
                            setIsMultiDeleteMode((prev) => !prev);
                            setSelectedCookIds(new Set());
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                            isMultiDeleteMode
                              ? "bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300"
                              : "bg-surface-2 border-border text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          }`}
                        >
                          {isMultiDeleteMode ? (
                            <>
                              <X className="w-3.5 h-3.5" />
                              <span>ยกเลิก</span>
                            </>
                          ) : (
                            <>
                              <CheckSquare className="w-3.5 h-3.5" />
                              <span>เลือกหลายรายการ</span>
                            </>
                          )}
                        </button>
                      </PermissionGate>
                    )}

                    <PermissionGate permission="duties.create">
                      <button
                        type="button"
                        onClick={() => openCookForm()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white border-0 cursor-pointer shadow-xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มแม่ครัว</span>
                      </button>
                    </PermissionGate>
                  </div>
                </div>

                {/* Multi-delete bar */}
                {isMultiDeleteMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={toggleSelectAllCooks}
                        className="px-3 py-1.5 rounded-lg bg-card hover:bg-muted text-foreground border border-border text-xs font-bold cursor-pointer"
                      >
                        {selectedCookIds.size === cooks.length
                          ? "ยกเลิกทั้งหมด"
                          : "เลือกทั้งหมด"}
                      </button>
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        เลือกแล้ว {selectedCookIds.size} / {cooks.length} คน
                      </span>
                    </div>

                    <PermissionGate permission="duties.delete">
                      <button
                        type="button"
                        onClick={handleBulkDeleteCooks}
                        disabled={selectedCookIds.size === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold border-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบที่เลือก ({selectedCookIds.size})</span>
                      </button>
                    </PermissionGate>
                  </div>
                )}

                {cooks.length === 0 ? (
                  <div className="text-center py-8 rounded-xl border border-dashed border-border bg-surface-2/60 text-xs font-semibold text-muted-foreground">
                    ยังไม่มีรายชื่อแม่ครัว
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {cooks.map((c) => {
                      const isSelected = selectedCookIds.has(c.id);
                      return (
                        <div
                          key={c.id}
                          onClick={() => isMultiDeleteMode && toggleSelectCook(c.id)}
                          className={`inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
                            isMultiDeleteMode
                              ? isSelected
                                ? "bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 cursor-pointer"
                                : "bg-surface-2 border-border hover:border-rose-300 cursor-pointer"
                              : "bg-surface-2/70 border-border/80 text-foreground"
                          }`}
                        >
                          {isMultiDeleteMode && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              readOnly
                              className="w-3.5 h-3.5 accent-rose-600 rounded"
                            />
                          )}
                          <span>{c.name}</span>
                          {!isMultiDeleteMode && (
                            <span className="inline-flex items-center gap-0.5 pl-1 border-l border-border/70">
                              <PermissionGate permission="duties.edit">
                                <button
                                  type="button"
                                  title="แก้ไขชื่อ"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openCookForm(c);
                                  }}
                                  className="p-1 rounded-md text-muted-foreground hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-card border-0 bg-transparent cursor-pointer transition-colors"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </PermissionGate>
                              <PermissionGate permission="duties.delete">
                                <button
                                  type="button"
                                  title="ลบรายชื่อ"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteCook(c);
                                  }}
                                  className="p-1 rounded-md text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 hover:bg-card border-0 bg-transparent cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </PermissionGate>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Section B: Cook Duty Groups + Integrated Print Actions */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                      กลุ่มเวรแม่ครัว ({sortedCookGroups.length} กลุ่ม)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      หมุนเวรรายวันตามวันเปิดเรียนจริง
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {sortedCookGroups.length > 0 && dutySettings && (
                      <>
                        <button
                          type="button"
                          onClick={() => printCookSchedule("weekly")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-card hover:bg-muted text-foreground border border-border cursor-pointer transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5 text-indigo-500" />
                          <span>พิมพ์รายสัปดาห์</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => printCookSchedule("monthly")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-card hover:bg-muted text-foreground border border-border cursor-pointer transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5 text-indigo-500" />
                          <span>พิมพ์รายเดือน</span>
                        </button>
                      </>
                    )}

                    <PermissionGate permission="duties.create">
                      <button
                        type="button"
                        onClick={() => openCookGroupForm()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs sm:text-sm font-bold shadow-sm border-0 cursor-pointer transition-all"
                      >
                        <Plus className="w-4 h-4" />
                        <span>เพิ่มกลุ่มเวร</span>
                      </button>
                    </PermissionGate>
                  </div>
                </div>

                {sortedCookGroups.length === 0 ? (
                  <div className="text-center py-10 rounded-2xl border border-dashed border-border bg-surface-2/60 text-sm font-bold text-muted-foreground">
                    ยังไม่มีกลุ่มเวรแม่ครัว
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {sortedCookGroups.map((g) => (
                      <div
                        key={g.id}
                        className="rounded-2xl border border-border bg-card p-4 space-y-2.5 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-lg bg-teal-500/12 text-teal-700 dark:text-teal-300 text-xs font-extrabold shrink-0">
                              #{g.order_no}
                            </span>
                            <h4 className="font-extrabold text-sm text-foreground truncate">
                              {g.name}
                            </h4>
                            <span className="text-[11px] font-semibold text-subtle-foreground shrink-0">
                              ({g.members.length} คน)
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <PermissionGate permission="duties.edit">
                              <button
                                type="button"
                                onClick={() => openCookGroupForm(g)}
                                title="แก้ไขกลุ่ม"
                                className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border-0 bg-transparent cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </PermissionGate>
                            <PermissionGate permission="duties.delete">
                              <button
                                type="button"
                                onClick={() => handleDeleteCookGroup(g)}
                                title="ลบกลุ่ม"
                                className="p-1.5 rounded-lg text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 border-0 bg-transparent cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </PermissionGate>
                          </div>
                        </div>

                        <Chips items={g.members.map((m) => m.name)} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =================================================================
              4. DUTY ROTATION SETTINGS SUB-TAB
              ================================================================= */}
          {activeSubTab === "settings" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                    จุดเริ่มต้นการหมุนเวร (Anchor Settings)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    กำหนดวันที่ตั้งต้นและลำดับกลุ่มเริ่มต้นสำหรับคำนวณตารางเวรอัตโนมัติ
                  </p>
                </div>

                <PermissionGate permission="duties.manage">
                  <button
                    type="button"
                    onClick={openDutySettingsForm}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs sm:text-sm font-bold shadow-sm border-0 cursor-pointer shrink-0 transition-all"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>แก้ไขการตั้งค่าเริ่มต้น</span>
                  </button>
                </PermissionGate>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Users className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-foreground">
                        เวรครูประจำสัปดาห์
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        เปลี่ยนกลุ่มทุกสัปดาห์การเรียน
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-border/60 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground font-medium">วันตั้งต้น</span>
                      <span className="font-bold text-foreground">
                        {dutySettings ? formatThaiDate(dutySettings.teacher_anchor_date) : "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground font-medium">
                        กลุ่มเริ่มต้น ณ วันตั้งต้น
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold">
                        ลำดับที่ {dutySettings?.teacher_anchor_offset ?? 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <UtensilsCrossed className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-foreground">
                        เวรแม่ครัวประจำวัน
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        เปลี่ยนกลุ่มทุกวันเปิดเรียนจริง
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-border/60 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground font-medium">วันตั้งต้น</span>
                      <span className="font-bold text-foreground">
                        {dutySettings ? formatThaiDate(dutySettings.cook_anchor_date) : "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground font-medium">
                        กลุ่มเริ่มต้น ณ วันตั้งต้น
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-teal-500/10 text-teal-700 dark:text-teal-300 font-bold">
                        ลำดับที่ {dutySettings?.cook_anchor_offset ?? 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
