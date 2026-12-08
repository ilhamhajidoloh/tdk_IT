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
  FileText,
  FileSpreadsheet,
} from "lucide-react";
import SectionHeader from "../SectionHeader";
import { Drawer, Button } from "../ui";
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

const swalPopupClasses = {
  popup: "rounded-3xl border border-border/50 p-8 shadow-xl bg-card max-w-md w-full",
  title: "text-2xl font-extrabold text-foreground mb-4",
  confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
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

  // Drawer state (replaces Swal HTML forms)
  type DutyDrawerState =
    | null
    | { kind: "news"; existing?: NewsItem }
    | { kind: "teacher-group"; existing?: TeacherGroup }
    | { kind: "cook"; existing?: CookItem }
    | { kind: "cook-group"; existing?: CookGroup }
    | { kind: "template" }
    | { kind: "settings" };

  const [dutyDrawer, setDutyDrawer] = useState<DutyDrawerState>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [drawerSaving, setDrawerSaving] = useState(false);

  // News drawer fields
  const [newsTitle, setNewsTitle] = useState("");
  const [newsContent, setNewsContent] = useState("");
  const [newsAudience, setNewsAudience] = useState<"all" | "admin" | "teacher" | "student">("all");
  const [newsPublished, setNewsPublished] = useState(true);
  const [newsExpiresAt, setNewsExpiresAt] = useState("");

  // Group drawer fields (shared by teacher-group & cook-group)
  const [groupName, setGroupName] = useState("");
  const [groupOrder, setGroupOrder] = useState(0);
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);

  // Cook drawer field
  const [cookName, setCookName] = useState("");

  // Settings drawer fields
  const [teacherAnchor, setTeacherAnchor] = useState("");
  const [teacherOffset, setTeacherOffset] = useState(0);
  const [cookAnchor, setCookAnchor] = useState("");
  const [cookOffset, setCookOffset] = useState(0);

  // ---------- News ----------
  const openNewsForm = (existing?: NewsItem) => {
    setNewsTitle(existing?.title ?? "");
    setNewsContent(existing?.content ?? "");
    setNewsAudience(existing?.target_audience ?? "all");
    setNewsPublished(existing?.is_published !== false);
    setNewsExpiresAt(toDateTimeLocalValue(existing?.expires_at));
    setDrawerError(null);
    setDutyDrawer({ kind: "news", existing });
  };

  const handleSaveNewsDrawer = async () => {
    if (dutyDrawer?.kind !== "news") return;
    if (!newsTitle.trim() || !newsContent.trim()) {
      setDrawerError("กรุณากรอกหัวข้อและรายละเอียดข่าว");
      return;
    }
    setDrawerError(null);
    setDrawerSaving(true);
    try {
      const existing = dutyDrawer.existing;
      const url = existing ? `/api/news/${existing.id}` : "/api/news";
      const res = await fetch(url, {
        method: existing ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          title: newsTitle.trim(),
          content: newsContent.trim(),
          target_audience: newsAudience,
          is_published: newsPublished,
          expires_at: newsExpiresAt ? new Date(newsExpiresAt).toISOString() : null,
        }),
      });
      if (res.ok) {
        setDutyDrawer(null);
        Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
        loadAll();
      } else {
        setDrawerError("บันทึกไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setDrawerError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDrawerSaving(false);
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
  const openTeacherGroupForm = (existing?: TeacherGroup) => {
    setGroupName(existing?.name ?? "");
    setGroupOrder(existing?.order_no ?? teacherGroups.length);
    setGroupMemberIds(existing?.members.map((m) => m.id) ?? []);
    setDrawerError(null);
    setDutyDrawer({ kind: "teacher-group", existing });
  };

  const handleSaveTeacherGroupDrawer = async () => {
    if (dutyDrawer?.kind !== "teacher-group") return;
    if (!groupName.trim()) {
      setDrawerError("กรุณากรอกชื่อกลุ่ม");
      return;
    }
    setDrawerError(null);
    setDrawerSaving(true);
    try {
      const existing = dutyDrawer.existing;
      const url = existing ? `/api/teacher-duty-groups/${existing.id}` : "/api/teacher-duty-groups";
      const res = await fetch(url, {
        method: existing ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          name: groupName.trim(),
          order_no: groupOrder,
          teacher_ids: groupMemberIds,
        }),
      });
      if (res.ok) {
        setDutyDrawer(null);
        Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
        loadAll();
      } else {
        setDrawerError("บันทึกไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setDrawerError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDrawerSaving(false);
    }
  };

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
  const openCookForm = (existing?: CookItem) => {
    setCookName(existing?.name ?? "");
    setDrawerError(null);
    setDutyDrawer({ kind: "cook", existing });
  };

  const handleSaveCookDrawer = async () => {
    if (dutyDrawer?.kind !== "cook") return;
    if (!cookName.trim()) {
      setDrawerError("กรุณากรอกชื่อ");
      return;
    }
    setDrawerError(null);
    setDrawerSaving(true);
    try {
      const existing = dutyDrawer.existing;
      const url = existing ? `/api/cooks/${existing.id}` : "/api/cooks";
      const res = await fetch(url, {
        method: existing ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify({ name: cookName.trim() }),
      });
      if (res.ok) {
        setDutyDrawer(null);
        Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
        loadAll();
      } else {
        setDrawerError("บันทึกไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setDrawerError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDrawerSaving(false);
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
  const openCookGroupForm = (existing?: CookGroup) => {
    setGroupName(existing?.name ?? "");
    setGroupOrder(existing?.order_no ?? cookGroups.length);
    setGroupMemberIds(existing?.members.map((m) => m.id) ?? []);
    setDrawerError(null);
    setDutyDrawer({ kind: "cook-group", existing });
  };

  const handleSaveCookGroupDrawer = async () => {
    if (dutyDrawer?.kind !== "cook-group") return;
    if (!groupName.trim()) {
      setDrawerError("กรุณากรอกชื่อกลุ่ม");
      return;
    }
    setDrawerError(null);
    setDrawerSaving(true);
    try {
      const existing = dutyDrawer.existing;
      const url = existing ? `/api/cook-duty-groups/${existing.id}` : "/api/cook-duty-groups";
      const res = await fetch(url, {
        method: existing ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          name: groupName.trim(),
          order_no: groupOrder,
          cook_ids: groupMemberIds,
        }),
      });
      if (res.ok) {
        setDutyDrawer(null);
        Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
        loadAll();
      } else {
        setDrawerError("บันทึกไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setDrawerError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDrawerSaving(false);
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
    setDrawerError(null);
    setDutyDrawer({ kind: "template" });
  };

  // ---------- Duty rotation settings ----------
  const openDutySettingsForm = () => {
    setTeacherAnchor(dutySettings?.teacher_anchor_date ?? "");
    setTeacherOffset(dutySettings?.teacher_anchor_offset ?? 0);
    setCookAnchor(dutySettings?.cook_anchor_date ?? "");
    setCookOffset(dutySettings?.cook_anchor_offset ?? 0);
    setDrawerError(null);
    setDutyDrawer({ kind: "settings" });
  };

  const handleSaveDutySettingsDrawer = async () => {
    if (dutyDrawer?.kind !== "settings") return;
    if (!teacherAnchor || !cookAnchor) {
      setDrawerError("กรุณาเลือกวันที่ให้ครบถ้วน");
      return;
    }
    setDrawerError(null);
    setDrawerSaving(true);
    try {
      const res = await fetch("/api/duty-settings", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          teacher_anchor_date: teacherAnchor,
          teacher_anchor_offset: teacherOffset,
          cook_anchor_date: cookAnchor,
          cook_anchor_offset: cookOffset,
        }),
      });
      if (res.ok) {
        setDutyDrawer(null);
        Swal.fire({ icon: "success", title: "บันทึกสำเร็จ", timer: 1200, showConfirmButton: false });
        loadAll();
      } else {
        setDrawerError("บันทึกไม่สำเร็จ กรุณาลองใหม่");
      }
    } catch {
      setDrawerError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setDrawerSaving(false);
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

      {/* Unified React Drawer (replaces Swal HTML forms) */}
      <Drawer
        open={Boolean(dutyDrawer)}
        onClose={() => !drawerSaving && setDutyDrawer(null)}
        title={
          dutyDrawer?.kind === "news"
            ? dutyDrawer.existing
              ? "แก้ไขข่าวประชาสัมพันธ์"
              : "เพิ่มข่าวประชาสัมพันธ์"
            : dutyDrawer?.kind === "teacher-group"
            ? dutyDrawer.existing
              ? "แก้ไขกลุ่มเวรครู"
              : "เพิ่มกลุ่มเวรครู"
            : dutyDrawer?.kind === "cook"
            ? dutyDrawer.existing
              ? "แก้ไขชื่อแม่ครัว"
              : "เพิ่มแม่ครัว"
            : dutyDrawer?.kind === "cook-group"
            ? dutyDrawer.existing
              ? "แก้ไขกลุ่มเวรแม่ครัว"
              : "เพิ่มกลุ่มเวรแม่ครัว"
            : dutyDrawer?.kind === "template"
            ? "ดาวน์โหลดเทมเพลตนำเข้า"
            : dutyDrawer?.kind === "settings"
            ? "ตั้งค่าจุดเริ่มต้นการหมุนเวร"
            : ""
        }
        widthClassName="max-w-md"
        footer={
          dutyDrawer &&
          (dutyDrawer.kind === "template" ? (
            <Button variant="secondary" onClick={() => setDutyDrawer(null)}>
              ปิด
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => setDutyDrawer(null)}
                disabled={drawerSaving}
              >
                ยกเลิก
              </Button>
              <Button
                variant="primary"
                loading={drawerSaving}
                onClick={() => {
                  if (dutyDrawer.kind === "news") void handleSaveNewsDrawer();
                  else if (dutyDrawer.kind === "teacher-group") void handleSaveTeacherGroupDrawer();
                  else if (dutyDrawer.kind === "cook") void handleSaveCookDrawer();
                  else if (dutyDrawer.kind === "cook-group") void handleSaveCookGroupDrawer();
                  else if (dutyDrawer.kind === "settings") void handleSaveDutySettingsDrawer();
                }}
              >
                บันทึก
              </Button>
            </>
          ))
        }
      >
        {dutyDrawer && (
          <div className="space-y-4">
            {drawerError && (
              <div className="p-3 rounded-lg bg-[var(--status-danger-soft)] text-[var(--status-danger)] text-xs font-semibold">
                {drawerError}
              </div>
            )}

            {dutyDrawer.kind === "news" && (
              <>
                <div>
                  <label htmlFor="duty-news-title" className="lbl block mb-1.5">
                    หัวข้อข่าว <span className="text-[var(--status-danger)]">*</span>
                  </label>
                  <input
                    id="duty-news-title"
                    type="text"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="duty-news-content" className="lbl block mb-1.5">
                    รายละเอียด <span className="text-[var(--status-danger)]">*</span>
                  </label>
                  <textarea
                    id="duty-news-content"
                    rows={5}
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="duty-news-audience" className="lbl block mb-1.5">
                    กลุ่มเป้าหมาย <span className="text-[var(--status-danger)]">*</span>
                  </label>
                  <select
                    id="duty-news-audience"
                    value={newsAudience}
                    onChange={(e) =>
                      setNewsAudience(
                        e.target.value as "all" | "admin" | "teacher" | "student"
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  >
                    <option value="all">ทุกคน (ผู้ดูแลระบบ, ครู, นักเรียน)</option>
                    <option value="admin">ผู้ดูแลระบบเท่านั้น</option>
                    <option value="teacher">ครูเท่านั้น</option>
                    <option value="student">นักเรียนเท่านั้น</option>
                  </select>
                </div>
                <label className="flex items-center gap-2.5 text-sm text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newsPublished}
                    onChange={(e) => setNewsPublished(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                  <span>เผยแพร่บนหน้าแรกทันที</span>
                </label>
                <div>
                  <label htmlFor="duty-news-expires" className="lbl block mb-1.5">
                    วัน–เวลาหมดอายุ <span className="normal-case font-normal">(ไม่บังคับ)</span>
                  </label>
                  <input
                    id="duty-news-expires"
                    type="datetime-local"
                    value={newsExpiresAt}
                    onChange={(e) => setNewsExpiresAt(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  />
                  <p className="text-xs text-[var(--ink-muted)] mt-1.5">
                    เมื่อถึงเวลานี้ ข่าวจะไม่แสดงบนหน้าหลัก แต่ยังจัดการได้ที่นี่
                  </p>
                </div>
              </>
            )}

            {dutyDrawer.kind === "teacher-group" && (() => {
              const otherGroupByTeacherId = new Map<string, string>();
              teacherGroups.forEach((g) => {
                if (g.id === dutyDrawer.existing?.id) return;
                g.members.forEach((m) => otherGroupByTeacherId.set(m.id, g.name));
              });
              return (
                <>
                  <div>
                    <label htmlFor="duty-tg-name" className="lbl block mb-1.5">
                      ชื่อกลุ่ม <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <input
                      id="duty-tg-name"
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="เช่น กลุ่ม 1"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="duty-tg-order" className="lbl block mb-1.5">
                      ลำดับการหมุนเวร (เริ่มที่ 0)
                    </label>
                    <p className="text-[11px] text-[var(--ink-muted)] mb-1.5">
                      แต่ละกลุ่มขึ้นเวร 1 สัปดาห์การเรียน (นับเฉพาะวันเปิดเรียนจริง) แล้วหมุนไปกลุ่มถัดไป
                    </p>
                    <input
                      id="duty-tg-order"
                      type="number"
                      min={0}
                      value={groupOrder}
                      onChange={(e) => setGroupOrder(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] tabular-nums"
                    />
                  </div>
                  <div>
                    <div className="lbl mb-1">สมาชิกครูในกลุ่ม</div>
                    <p className="text-[11px] text-[var(--ink-muted)] mb-2">
                      ครู 1 คนอยู่ได้เพียง 1 กลุ่ม ครูที่อยู่กลุ่มอื่นแล้วจะเลือกไม่ได้ ต้องนำออกจากกลุ่มเดิมก่อน
                    </p>
                    <div className="max-h-56 overflow-y-auto space-y-1.5 border border-[var(--border-hairline)] rounded-lg p-3 bg-[var(--surface-canvas)]">
                      {teachers.length === 0 ? (
                        <p className="text-xs text-[var(--ink-muted)]">ไม่มีรายชื่อครูในระบบ</p>
                      ) : (
                        teachers.map((t) => {
                          const otherName = otherGroupByTeacherId.get(t.id);
                          const checked = groupMemberIds.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`flex items-center gap-2 text-sm ${
                                otherName
                                  ? "text-[var(--ink-muted)] opacity-60 cursor-not-allowed"
                                  : "text-[var(--ink)] cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={Boolean(otherName)}
                                onChange={(e) => {
                                  setGroupMemberIds((prev) =>
                                    e.target.checked
                                      ? [...prev, t.id]
                                      : prev.filter((id) => id !== t.id)
                                  );
                                }}
                                className="w-4 h-4 accent-[var(--accent)]"
                              />
                              <span>{t.username}</span>
                              {otherName && (
                                <span className="text-[10px] text-[var(--status-warn)] font-semibold">
                                  (อยู่ในกลุ่ม {otherName})
                                </span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            {dutyDrawer.kind === "cook" && (
              <div>
                <label htmlFor="duty-cook-name" className="lbl block mb-1.5">
                  ชื่อ-นามสกุล <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  id="duty-cook-name"
                  type="text"
                  value={cookName}
                  onChange={(e) => setCookName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                />
              </div>
            )}

            {dutyDrawer.kind === "cook-group" && (() => {
              const otherGroupByCookId = new Map<string, string>();
              cookGroups.forEach((g) => {
                if (g.id === dutyDrawer.existing?.id) return;
                g.members.forEach((m) => otherGroupByCookId.set(m.id, g.name));
              });
              return (
                <>
                  <div>
                    <label htmlFor="duty-cg-name" className="lbl block mb-1.5">
                      ชื่อกลุ่ม <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <input
                      id="duty-cg-name"
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="เช่น กลุ่ม 1"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="duty-cg-order" className="lbl block mb-1.5">
                      ลำดับการหมุนเวร (เริ่มที่ 0)
                    </label>
                    <p className="text-[11px] text-[var(--ink-muted)] mb-1.5">
                      แต่ละกลุ่มขึ้นเวรทั้งกลุ่มพร้อมกัน 1 วันเปิดเรียน แล้วหมุนไปกลุ่มถัดไปในวันเปิดเรียนถัดไป
                    </p>
                    <input
                      id="duty-cg-order"
                      type="number"
                      min={0}
                      value={groupOrder}
                      onChange={(e) => setGroupOrder(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] tabular-nums"
                    />
                  </div>
                  <div>
                    <div className="lbl mb-1">สมาชิกแม่ครัวในกลุ่ม</div>
                    <p className="text-[11px] text-[var(--ink-muted)] mb-2">
                      แม่ครัว 1 คนอยู่ได้เพียง 1 กลุ่ม คนที่อยู่กลุ่มอื่นแล้วจะเลือกไม่ได้ ต้องนำออกจากกลุ่มเดิมก่อน
                    </p>
                    <div className="max-h-56 overflow-y-auto space-y-1.5 border border-[var(--border-hairline)] rounded-lg p-3 bg-[var(--surface-canvas)]">
                      {cooks.length === 0 ? (
                        <p className="text-xs text-[var(--ink-muted)]">ยังไม่มีรายชื่อแม่ครัว</p>
                      ) : (
                        cooks.map((c) => {
                          const otherName = otherGroupByCookId.get(c.id);
                          const checked = groupMemberIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`flex items-center gap-2 text-sm ${
                                otherName
                                  ? "text-[var(--ink-muted)] opacity-60 cursor-not-allowed"
                                  : "text-[var(--ink)] cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={Boolean(otherName)}
                                onChange={(e) => {
                                  setGroupMemberIds((prev) =>
                                    e.target.checked
                                      ? [...prev, c.id]
                                      : prev.filter((id) => id !== c.id)
                                  );
                                }}
                                className="w-4 h-4 accent-[var(--accent)]"
                              />
                              <span>{c.name}</span>
                              {otherName && (
                                <span className="text-[10px] text-[var(--status-warn)] font-semibold">
                                  (อยู่ในกลุ่ม {otherName})
                                </span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            {dutyDrawer.kind === "template" && (
              <div className="space-y-4">
                <div>
                  <p className="lbl uppercase mb-2">แบบที่ 1: เฉพาะรายชื่อ</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      icon={<FileText className="w-4 h-4" />}
                      onClick={() => {
                        downloadTemplate("name", "txt");
                        setDutyDrawer(null);
                      }}
                    >
                      ข้อความ (.txt)
                    </Button>
                    <Button
                      variant="secondary"
                      icon={<FileSpreadsheet className="w-4 h-4" />}
                      onClick={() => {
                        downloadTemplate("name", "csv");
                        setDutyDrawer(null);
                      }}
                    >
                      ตาราง (.csv)
                    </Button>
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--border-hairline)]">
                  <p className="lbl uppercase mb-2">
                    แบบที่ 2: รายชื่อพร้อมจัดกลุ่ม (ชื่อ, กลุ่ม)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      icon={<FileText className="w-4 h-4" />}
                      onClick={() => {
                        downloadTemplate("name-group", "txt");
                        setDutyDrawer(null);
                      }}
                    >
                      ข้อความ (.txt)
                    </Button>
                    <Button
                      variant="secondary"
                      icon={<FileSpreadsheet className="w-4 h-4" />}
                      onClick={() => {
                        downloadTemplate("name-group", "csv");
                        setDutyDrawer(null);
                      }}
                    >
                      ตาราง (.csv)
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {dutyDrawer.kind === "settings" && (
              <>
                <div className="p-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-xs text-[var(--ink)] font-medium">
                  สามารถกำหนดได้ว่า ณ วันที่ตั้งต้น (Anchor Date) ให้ระบบเริ่มรันเวรด้วยกลุ่มลำดับที่เท่าใด (เช่น สำหรับสัปดาห์แรกของการเปิดใช้เว็บ)
                </div>
                <div>
                  <label htmlFor="duty-teacher-anchor" className="lbl block mb-1.5">
                    วันเริ่มต้นของกลุ่มเวรครู
                  </label>
                  <input
                    id="duty-teacher-anchor"
                    type="date"
                    value={teacherAnchor}
                    onChange={(e) => setTeacherAnchor(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="duty-teacher-offset" className="lbl block mb-1.5">
                    กลุ่มเวรครูเริ่มต้น (ระบุลำดับ เช่น 3)
                  </label>
                  <input
                    id="duty-teacher-offset"
                    type="number"
                    min={0}
                    value={teacherOffset}
                    onChange={(e) => setTeacherOffset(Number(e.target.value || 0))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] tabular-nums"
                  />
                </div>
                <div className="border-t border-[var(--border-hairline)] pt-3">
                  <label htmlFor="duty-cook-anchor" className="lbl block mb-1.5">
                    วันเริ่มต้นของกลุ่มเวรแม่ครัว
                  </label>
                  <input
                    id="duty-cook-anchor"
                    type="date"
                    value={cookAnchor}
                    onChange={(e) => setCookAnchor(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label htmlFor="duty-cook-offset" className="lbl block mb-1.5">
                    กลุ่มเวรแม่ครัวเริ่มต้น (ระบุลำดับ เช่น 7)
                  </label>
                  <input
                    id="duty-cook-offset"
                    type="number"
                    min={0}
                    value={cookOffset}
                    onChange={(e) => setCookOffset(Number(e.target.value || 0))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] tabular-nums"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
