"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  X,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  RotateCcw,
  Shuffle,
  Pencil,
  ChevronDown,
  Users,
  Building2,
  BarChart3,
} from "lucide-react";
import { Drawer, Button } from "../ui";
import { type DBStudent, type SystemSetting } from "../types";
import SectionHeader from "../SectionHeader";
import TermSelector from "../TermSelector";
import PaginationBar, { usePagination } from "../PaginationBar";
import Swal from "sweetalert2";
import PermissionGate from "@/app/components/PermissionGate";

interface StudentsTabProps {
  settingsList: SystemSetting[];
  selectedSettingId: number | null;
  setSelectedSettingId: (id: number) => void;
  loadClassrooms: (settingId: number, token: string) => void;
  loadStudents: (settingId: number, token: string) => void;
  token: string | null;
  filteredStudents: DBStudent[];
  studentFilterClassroomId: string;
  setStudentFilterClassroomId: (id: string) => void;
  classrooms: {
    id: string;
    name: string;
    name_thai?: string | null;
    name_rumi?: string | null;
    name_jawi?: string | null;
    student_count?: number | null;
    is_graduating?: boolean;
  }[];
  exportLanguage: "th" | "ms-rumi" | "ms-jawi";
  setExportLanguage: (lang: "th" | "ms-rumi" | "ms-jawi") => void;
  handleExportStudents: () => void;
  handleExportStudentsExcel: () => void;
  handleRandomStudentNumbers: () => void;
  setStudents: React.Dispatch<React.SetStateAction<DBStudent[]>>;
  handleUpdateStudentNumber: (studentDbId: string, rawValue: string) => void;
  handleEditStudent?: (student: DBStudent) => void;
  onViewStudentScores?: (student: DBStudent) => void;
}

const EXPORT_LANG_OPTIONS: { value: "th" | "ms-rumi" | "ms-jawi"; label: string }[] = [
  { value: "th", label: "ไทย" },
  { value: "ms-rumi", label: "Rumi" },
  { value: "ms-jawi", label: "Jawi" },
];

function GenderBadge({ gender }: { gender?: "male" | "female" | null }) {
  if (gender === "male") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/25">
        ชาย
      </span>
    );
  }
  if (gender === "female") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-pink-50 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 border border-pink-200/70 dark:border-pink-500/25">
        หญิง
      </span>
    );
  }
  return <span className="text-xs text-subtle-foreground">-</span>;
}

function StatusBadge({ student }: { student: DBStudent }) {
  const st = student.status || "active";
  if (st === "graduated") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        จบการศึกษา{student.graduation_year ? ` (${student.graduation_year})` : ""}
      </span>
    );
  }
  if (st === "resigned") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        ลาออก/จำหน่าย
      </span>
    );
  }
  if (st === "expired") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
        สิ้นสุดการจัดเก็บ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/25">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
      กำลังศึกษา
    </span>
  );
}

export default function StudentsTab({
  settingsList,
  selectedSettingId,
  setSelectedSettingId,
  loadClassrooms,
  loadStudents,
  token,
  filteredStudents,
  studentFilterClassroomId,
  setStudentFilterClassroomId,
  classrooms,
  exportLanguage,
  setExportLanguage,
  handleExportStudents,
  handleExportStudentsExcel,
  handleRandomStudentNumbers,
  setStudents,
  handleUpdateStudentNumber,
  onViewStudentScores,
}: StudentsTabProps) {
  const [selectedStudent, setSelectedStudent] = useState<DBStudent | null>(null);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("view");
  const [editStudentId, setEditStudentId] = useState("");
  const [editName, setEditName] = useState("");
  const [editGender, setEditGender] = useState<"" | "male" | "female">("");
  const [editClassroomId, setEditClassroomId] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingStudent, setSavingStudent] = useState(false);

  const openStudentDrawer = (student: DBStudent, mode: "view" | "edit") => {
    setSelectedStudent(student);
    setDrawerMode(mode);
    setEditStudentId(student.student_id || "");
    setEditName(student.name || "");
    setEditGender((student.gender as "" | "male" | "female") || "");
    setEditClassroomId(student.classroom_id || "");
    setEditError(null);
  };

  const handleSaveStudentDrawer = async () => {
    if (!selectedStudent || !token) return;
    if (!editStudentId.trim()) {
      setEditError("กรุณากรอกรหัสนักเรียน");
      return;
    }
    if (!editName.trim()) {
      setEditError("กรุณากรอกชื่อ-นามสกุล");
      return;
    }
    setEditError(null);
    setSavingStudent(true);
    try {
      const res = await fetch(`/api/students/${selectedStudent.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          student_id: editStudentId.trim(),
          name: editName.trim(),
          gender: editGender || null,
          classroom_id: editClassroomId || null,
          setting_id: selectedSettingId,
          status: selectedStudent.status || "active",
          graduation_year: selectedStudent.graduation_year ?? null,
          graduation_date: selectedStudent.graduation_date ?? null,
          status_note: selectedStudent.status_note ?? null,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        setEditError(errorData.error || "แก้ไขนักเรียนไม่สำเร็จ");
        return;
      }
      setSelectedStudent(null);
      if (selectedSettingId) {
        loadStudents(selectedSettingId, token);
      }
      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "แก้ไขข้อมูลนักเรียนเรียบร้อยแล้ว",
        confirmButtonColor: "var(--primary)",
      });
    } catch {
      setEditError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSavingStudent(false);
    }
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState<"all" | "male" | "female" | "unspecified">("all");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const activeStudentSetting = settingsList.find((s) => s.id === selectedSettingId);

  const classroomMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classrooms) {
      map.set(c.id, c.name);
    }
    return map;
  }, [classrooms]);

  const graduatingClassroomIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of classrooms) {
      if (c.is_graduating === true) set.add(c.id);
    }
    return set;
  }, [classrooms]);

  const activeClassrooms = useMemo(
    () => classrooms.filter((c) => (c.student_count ?? 0) > 0),
    [classrooms]
  );

  const displayedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return filteredStudents.filter((s) => {
      if (genderFilter === "male" && s.gender !== "male") return false;
      if (genderFilter === "female" && s.gender !== "female") return false;
      if (genderFilter === "unspecified" && (s.gender === "male" || s.gender === "female")) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.student_id.toLowerCase().includes(q) ||
        (s.student_number != null && String(s.student_number).includes(q))
      );
    });
  }, [filteredStudents, searchQuery, genderFilter]);

  const {
    paginatedItems: paginatedStudents,
    currentPage,
    setCurrentPage,
    perPage,
    setPerPage,
    totalPages,
    totalItems,
  } = usePagination(displayedStudents, 5);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const isFinalTerm = activeStudentSetting?.is_final_term === true;

  const handleBatchGraduate = async () => {
    if (!selectedSettingId || !token) return;

    if (!isFinalTerm) {
      await Swal.fire({
        icon: "info",
        title: "ทำรายการได้เฉพาะเทอมสุดท้ายของปีการศึกษา",
        html: `
          <div style="text-align:left; font-size: 13px; line-height: 1.7;">
            <p>ภาคเรียนที่เลือกอยู่ในขณะนี้ (<b>ปีการศึกษา ${escapeHtml(String(activeStudentSetting?.academic_year || "-"))} เทอม ${escapeHtml(String(activeStudentSetting?.term || "-"))}</b>) ยังไม่ได้ถูกกำหนดให้เป็น <b>"เทอมสุดท้ายของปีการศึกษา"</b></p>
            <p style="margin-top:8px; color:var(--muted-foreground);">กรุณาไปที่เมนู <b>ตั้งค่าปีการศึกษา</b> แล้วติ๊กเลือก <b>"เป็นเทอมสุดท้ายของปีการศึกษา"</b> สำหรับเทอมจบปี (เช่น เทอม 2 หรือ เทอม 3) ก่อนดำเนินการ</p>
          </div>
        `,
        confirmButtonText: "เข้าใจแล้ว",
        confirmButtonColor: "var(--primary)",
      });
      return;
    }

    const graduatingClassrooms = classrooms.filter((c) => c.is_graduating === true);
    if (graduatingClassrooms.length === 0) {
      await Swal.fire({
        icon: "warning",
        title: "ยังไม่ได้กำหนดชั้นสุดท้าย",
        html: `<div style="text-align:left; font-size:13px; line-height:1.7;">ไม่พบชั้นเรียนที่ติ๊กเป็น <b>"ชั้นสุดท้าย"</b> ในภาคเรียนนี้<br/><span style="color:var(--muted-foreground);">กรุณาไปที่เมนู <b>จัดการชั้นเรียน</b> แล้วติ๊กชั้นเรียนที่เป็นชั้นสุดท้ายก่อนดำเนินการ</span></div>`,
        confirmButtonText: "เข้าใจแล้ว",
        confirmButtonColor: "var(--primary)",
      });
      return;
    }

    const defaultGraduatingId = graduatingClassrooms[0].id;
    const classroomListHtml = graduatingClassrooms
      .map((c) => {
        const checked = c.id === defaultGraduatingId ? "checked" : "";
        const count = c.student_count ?? 0;
        return `
          <label style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border:1px solid var(--border); border-radius:10px; cursor:pointer; background:var(--card);">
            <span style="display:flex; align-items:center; gap:8px; min-width:0;">
              <input type="radio" name="swal-grad-classroom" class="swal-grad-classroom" value="${escapeHtml(c.id)}" ${checked} style="width:16px; height:16px; accent-color:#10b981; cursor:pointer;" />
              <span style="font-weight:700; color:var(--foreground); font-size:13px;">${escapeHtml(c.name)}</span>
            </span>
            <span style="font-size:12px; color:var(--muted-foreground); font-weight:600; white-space:nowrap;">${count} คน</span>
          </label>
        `;
      })
      .join("");

    const { value: formValues } = await Swal.fire({
      title: "🎓 อนุมัติจบการศึกษา",
      html: `
        <div style="text-align:left; font-size: 13px; line-height: 1.6;">
          <div style="padding:8px 12px; border-radius:10px; background:var(--success-soft); border:1px solid var(--success); color:var(--success); font-size:12px; font-weight:600; margin-bottom:12px;">
            ปีการศึกษา ${escapeHtml(String(activeStudentSetting?.academic_year || "-"))} · เทอม ${escapeHtml(String(activeStudentSetting?.term || "-"))} (เทอมสุดท้ายของปี)
          </div>
          <p style="margin-bottom:10px; color:var(--muted-foreground);">
            ระบบจะปรับสถานะนักเรียนที่กำลังศึกษาอยู่ในชั้นเรียนที่เลือกเป็น <b>"จบการศึกษา"</b> โดยอัตโนมัติ (เลือกได้ 1 ชั้นเรียน)
          </p>
          <div id="studentstab-group-1" style="font-weight:700; display:block; margin-bottom:6px; color:var(--foreground);">🏫 เลือกชั้นสุดท้ายที่จะอนุมัติจบการศึกษา:</div>
          <div style="max-height:190px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding:2px; margin-bottom:12px;">
            ${classroomListHtml}
          </div>
          <label for="swal-grad-date" style="font-weight:700; display:block; margin-top:8px; margin-bottom:4px; color:var(--foreground);">📅 วันที่อนุมัติจบการศึกษา:</label>
          <input id="swal-grad-date" type="date" class="swal2-input" value="${new Date().toISOString().split("T")[0]}" style="margin:0; width:100%; font-size:14px; box-sizing:border-box;" />
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ยืนยันอนุมัติจบการศึกษา",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--success)",
      preConfirm: () => {
        const gradDate = (document.getElementById("swal-grad-date") as HTMLInputElement).value;
        const selectedRadio = document.querySelector(
          'input[name="swal-grad-classroom"]:checked'
        ) as HTMLInputElement | null;
        const classroomId = selectedRadio?.value || "";

        if (!classroomId) {
          Swal.showValidationMessage("กรุณาเลือกชั้นเรียนที่จะอนุมัติจบการศึกษา");
          return false;
        }
        if (!gradDate) {
          Swal.showValidationMessage("กรุณาระบุวันที่จบการศึกษา");
          return false;
        }
        return { gradDate, classroomId };
      },
    });

    if (formValues) {
      Swal.showLoading();
      try {
        const res = await fetch("/api/admin/batch-promote", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            current_setting_id: selectedSettingId,
            graduation_date: formValues.gradDate,
            graduation_year: activeStudentSetting?.academic_year,
            graduating_classroom_id: formValues.classroomId,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          Swal.fire({
            icon: "success",
            title: "อนุมัติจบการศึกษาสำเร็จ!",
            html: `
              <div style="text-align:left; font-size:13px; line-height:1.8;">
                <p>🎓 นักเรียนที่อนุมัติจบการศึกษา: <b style="color:#10b981;">${data.graduatedCount} คน</b></p>
                <p style="font-size:12px; color:var(--muted-foreground);">ปีการศึกษาที่จบ: ${escapeHtml(String(data.academicYear || activeStudentSetting?.academic_year || "-"))}</p>
              </div>
            `,
          });
          loadStudents(selectedSettingId, token);
        } else {
          Swal.fire("เกิดข้อผิดพลาด", data.error || "ไม่สามารถอนุมัติจบการศึกษาได้", "error");
        }
      } catch {
        Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้", "error");
      }
    }
  };

  const handleCancelGraduate = async () => {
    if (!selectedSettingId || !token) return;

    let graduatedList: DBStudent[] = [];
    try {
      const res = await fetch(
        `/api/students?settingId=${selectedSettingId}&status=graduated`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) graduatedList = data;
      }
    } catch {
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถโหลดรายชื่อนักเรียนที่จบการศึกษาได้", "error");
      return;
    }

    const gradCountByClassroom = new Map<string, number>();
    for (const s of graduatedList) {
      if (s.classroom_id) {
        gradCountByClassroom.set(
          s.classroom_id,
          (gradCountByClassroom.get(s.classroom_id) || 0) + 1
        );
      }
    }

    const eligibleClassrooms = classrooms.filter(
      (c) => (gradCountByClassroom.get(c.id) || 0) > 0
    );

    if (eligibleClassrooms.length === 0) {
      await Swal.fire({
        icon: "info",
        title: "ไม่พบนักเรียนที่จบการศึกษาในภาคเรียนนี้",
        text: "ยังไม่มีนักเรียนที่มีสถานะจบการศึกษาให้ยกเลิกในภาคเรียนที่เลือก",
        confirmButtonText: "เข้าใจแล้ว",
        confirmButtonColor: "var(--primary)",
      });
      return;
    }

    const defaultClassroomId = eligibleClassrooms[0].id;
    const classroomListHtml = eligibleClassrooms
      .map((c) => {
        const checked = c.id === defaultClassroomId ? "checked" : "";
        const count = gradCountByClassroom.get(c.id) || 0;
        return `
          <label style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border:1px solid var(--border); border-radius:10px; cursor:pointer; background:var(--card);">
            <span style="display:flex; align-items:center; gap:8px; min-width:0;">
              <input type="radio" name="swal-cancel-grad-classroom" value="${escapeHtml(c.id)}" ${checked} style="width:16px; height:16px; accent-color:#f59e0b; cursor:pointer;" />
              <span style="font-weight:700; color:var(--foreground); font-size:13px;">${escapeHtml(c.name)}</span>
            </span>
            <span style="font-size:12px; color:#d97706; font-weight:700; white-space:nowrap;">จบแล้ว ${count} คน</span>
          </label>
        `;
      })
      .join("");

    const { value: classroomId } = await Swal.fire({
      title: "ยกเลิกการอนุมัติจบการศึกษา",
      html: `
        <div style="text-align:left; font-size: 13px; line-height: 1.6;">
          <div style="padding:8px 12px; border-radius:10px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.4); color:#b45309; font-size:12px; font-weight:600; margin-bottom:12px;">
            ปีการศึกษา ${escapeHtml(String(activeStudentSetting?.academic_year || "-"))} · เทอม ${escapeHtml(String(activeStudentSetting?.term || "-"))}
          </div>
          <p style="margin-bottom:10px; color:var(--muted-foreground);">
            ระบบจะคืนสถานะนักเรียนที่จบการศึกษาในชั้นเรียนที่เลือกกลับเป็น <b>"กำลังศึกษา"</b> และล้างวันที่/ปีที่จบการศึกษา (รวมถึงปลดล็อกบัญชีผู้ใช้ของนักเรียน)
          </p>
          <div id="studentstab-group-2" style="font-weight:700; display:block; margin-bottom:6px; color:var(--foreground);">🏫 เลือกชั้นเรียนที่ต้องการยกเลิกการอนุมัติจบ:</div>
          <div style="max-height:190px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding:2px;">
            ${classroomListHtml}
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ยืนยันยกเลิกอนุมัติจบ",
      cancelButtonText: "ปิด",
      confirmButtonColor: "var(--warning)",
      preConfirm: () => {
        const selectedRadio = document.querySelector(
          'input[name="swal-cancel-grad-classroom"]:checked'
        ) as HTMLInputElement | null;
        if (!selectedRadio?.value) {
          Swal.showValidationMessage("กรุณาเลือกชั้นเรียนที่ต้องการยกเลิก");
          return false;
        }
        return selectedRadio.value;
      },
    });

    if (classroomId) {
      Swal.showLoading();
      try {
        const res = await fetch("/api/admin/batch-promote", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            current_setting_id: selectedSettingId,
            graduating_classroom_id: classroomId,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          Swal.fire({
            icon: "success",
            title: "ยกเลิกการอนุมัติจบการศึกษาสำเร็จ!",
            html: `
              <div style="text-align:left; font-size:13px; line-height:1.8;">
                <p>คืนสถานะกลับเป็นกำลังศึกษา: <b style="color:#d97706;">${data.revertedCount} คน</b></p>
                <p style="font-size:12px; color:var(--muted-foreground);">ชั้นเรียน: ${escapeHtml(String(data.classroomName || "-"))}</p>
              </div>
            `,
          });
          loadStudents(selectedSettingId, token);
        } else {
          Swal.fire("เกิดข้อผิดพลาด", data.error || "ไม่สามารถยกเลิกการอนุมัติจบการศึกษาได้", "error");
        }
      } catch {
        Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้", "error");
      }
    }
  };

  const handleNumberChange = (studentId: string, rawVal: string) => {
    setStudents((prev) =>
      prev.map((item) =>
        item.id === studentId
          ? { ...item, student_number: rawVal === "" ? null : Number(rawVal) }
          : item
      )
    );
  };

  const handleStatusChange = async (
    student: DBStudent,
    nextStatus: "active" | "graduated" | "resigned" | "expired"
  ) => {
    if (!token || updatingStatusId === student.id) return;
    const prevStatus = student.status || "active";
    if (prevStatus === nextStatus) return;

    const nextGradYear =
      nextStatus === "graduated"
        ? student.graduation_year || activeStudentSetting?.academic_year || null
        : null;
    const nextGradDate =
      nextStatus === "graduated"
        ? student.graduation_date || new Date().toISOString().split("T")[0]
        : null;

    setUpdatingStatusId(student.id);
    setStudents((prev) =>
      prev.map((item) =>
        item.id === student.id
          ? {
              ...item,
              status: nextStatus,
              graduation_year: nextGradYear,
              graduation_date: nextGradDate,
            }
          : item
      )
    );

    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          student_id: student.student_id,
          name: student.name,
          classroom_id: student.classroom_id ?? null,
          setting_id: selectedSettingId,
          status: nextStatus,
          graduation_year: nextGradYear,
          graduation_date: nextGradDate,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "อัปเดตสถานะนักเรียนไม่สำเร็จ");
      }
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "อัปเดตสถานะเรียบร้อยแล้ว",
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (err: unknown) {
      setStudents((prev) =>
        prev.map((item) =>
          item.id === student.id
            ? {
                ...item,
                status: student.status,
                graduation_year: student.graduation_year,
                graduation_date: student.graduation_date,
              }
            : item
        )
      );
      Swal.fire(
        "ข้อผิดพลาด",
        err instanceof Error ? err.message : "อัปเดตสถานะนักเรียนไม่สำเร็จ",
        "error"
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const renderStatusControl = (student: DBStudent) => {
    const st = (student.status || "active") as "active" | "graduated" | "resigned" | "expired";
    const canGraduate =
      isFinalTerm &&
      Boolean(student.classroom_id && graduatingClassroomIds.has(student.classroom_id));
    const showGraduatedOption = canGraduate || st === "graduated";
    const toneClass =
      st === "graduated"
        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30"
        : st === "resigned"
        ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-500/30"
        : st === "expired"
        ? "bg-slate-100 dark:bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-500/30"
        : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-500/30";

    return (
      <PermissionGate permission="students.edit" fallback={<StatusBadge student={student} />}>
        <div className="relative inline-flex items-center">
          <select
            aria-label={`สถานะของ ${student.name}`}
            value={st}
            disabled={updatingStatusId === student.id}
            onChange={(e) =>
              handleStatusChange(
                student,
                e.target.value as "active" | "graduated" | "resigned" | "expired"
              )
            }
            className={`appearance-none rounded-full border pl-3 pr-7 py-1 text-xs font-semibold cursor-pointer outline-none transition-all focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 ${toneClass}`}
          >
            <option value="active" className="bg-card text-foreground">
              กำลังศึกษา
            </option>
            {showGraduatedOption && (
              <option value="graduated" className="bg-card text-foreground">
                จบการศึกษา{student.graduation_year ? ` (${student.graduation_year})` : ""}
              </option>
            )}
            <option value="resigned" className="bg-card text-foreground">
              ลาออก/จำหน่าย
            </option>
            <option value="expired" className="bg-card text-foreground">
              สิ้นสุดการจัดเก็บ
            </option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2 pointer-events-none opacity-70" />
        </div>
      </PermissionGate>
    );
  };

  return (
    <div className="p-6 md:p-8">
      <SectionHeader
        icon="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
        color="green"
        title="จัดการข้อมูลนักเรียน"
        subtitle={
          activeStudentSetting
            ? `ปีการศึกษา ${activeStudentSetting.academic_year} เทอม ${activeStudentSetting.term}`
            : "จัดการรายชื่อ เลขที่ และสถานะนักเรียนในแต่ละชั้นเรียน"
        }
        count={filteredStudents.length}
        countLabel="คน"
      >
        {/* Export Dropdown */}
        <PermissionGate permission="students.export">
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              className="bg-card border border-border text-foreground hover:bg-muted px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-muted-foreground" />
              <span>ส่งออกรายชื่อ</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
                  exportMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {exportMenuOpen && (
              <div className="absolute left-0 md:left-auto md:right-0 top-full mt-2 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-xl bg-card border border-border shadow-lg p-3 space-y-2.5 animate-fade-in">
                <div>
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 px-0.5">
                    ภาษาเอกสาร
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-muted border border-border">
                    {EXPORT_LANG_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setExportLanguage(opt.value)}
                        className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer border-0 ${
                          exportLanguage === opt.value
                            ? "bg-card text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground bg-transparent"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border pt-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExportStudents();
                    }}
                    className="w-full px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer border-0 bg-transparent"
                  >
                    <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    ส่งออกรายชื่อ (เอกสาร)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExportStudentsExcel();
                    }}
                    className="w-full px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer border-0 bg-transparent"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ส่งออกไฟล์ Excel
                  </button>
                </div>
              </div>
            )}
          </div>
        </PermissionGate>

        {/* Graduation CTA (enabled only in final term of academic year) */}
        <PermissionGate permission="students.promote">
          <button
            type="button"
            onClick={handleBatchGraduate}
            disabled={!selectedSettingId}
            title={
              isFinalTerm
                ? "อนุมัติจบการศึกษาสำหรับนักเรียนชั้นสุดท้าย"
                : "ทำรายการได้เฉพาะเทอมสุดท้ายของปีการศึกษา"
            }
            className={`px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              isFinalTerm
                ? "bg-emerald-600 hover:bg-emerald-700 text-white border-0"
                : "bg-muted hover:bg-muted/80 text-muted-foreground border border-border"
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>อนุมัติจบการศึกษา</span>
          </button>
          {isFinalTerm && (
            <button
              type="button"
              onClick={handleCancelGraduate}
              disabled={!selectedSettingId}
              title="ยกเลิกการอนุมัติจบการศึกษาและคืนสถานะนักเรียนเป็นกำลังศึกษา"
              className="px-3.5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ยกเลิกอนุมัติจบ</span>
            </button>
          )}
        </PermissionGate>
      </SectionHeader>

      {/* Term Selector */}
      <TermSelector
        settingsList={settingsList}
        selectedId={selectedSettingId}
        onSelect={(id) => {
          setSelectedSettingId(id);
          setStudentFilterClassroomId("unassigned");
          setSearchQuery("");
          if (token) {
            loadClassrooms(id, token);
            loadStudents(id, token);
          }
        }}
      />

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          {/* Classroom Filter */}
          <div className="relative w-full sm:w-56">
            <Building2 className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="เลือกชั้นเรียน"
              className="w-full pl-9 pr-8 py-2 bg-card border border-border rounded-xl text-sm font-semibold text-foreground hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all cursor-pointer appearance-none"
              value={studentFilterClassroomId}
              onChange={(e) => setStudentFilterClassroomId(e.target.value)}
            >
              <option value="unassigned">ยังไม่ระบุชั้นเรียน</option>
              {activeClassrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.name_thai && c.name_thai !== c.name ? ` (${c.name_thai})` : ""}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Gender Filter */}
          <div className="relative w-full sm:w-40">
            <select
              aria-label="กรองตามเพศ"
              className="w-full px-3 pr-8 py-2 bg-card border border-border rounded-xl text-sm font-semibold text-foreground hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all cursor-pointer appearance-none"
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as "all" | "male" | "female" | "unspecified")}
            >
              <option value="all">เพศ: ทั้งหมด</option>
              <option value="male">ชาย</option>
              <option value="female">หญิง</option>
              <option value="unspecified">ยังไม่ระบุเพศ</option>
            </select>
            <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล หรือรหัสนักเรียน..."
              className="w-full pl-9 pr-8 py-2 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer border-0 bg-transparent p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Count + Random Numbers */}
        <div className="flex items-center gap-2.5">
          {searchQuery && (
            <span className="text-xs font-semibold text-muted-foreground">
              พบ {displayedStudents.length} / {filteredStudents.length} คน
            </span>
          )}
          {filteredStudents.length > 0 && (
            <PermissionGate permission="students.edit">
              <button
                type="button"
                onClick={handleRandomStudentNumbers}
                title="กำหนดเลขที่แบบสุ่ม"
                className="px-3 py-2 rounded-xl bg-card border border-border text-foreground hover:bg-muted text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Shuffle className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                <span>สุ่มเลขที่</span>
              </button>
            </PermissionGate>
          )}
        </div>
      </div>

      {/* Empty State */}
      {displayedStudents.length === 0 ? (
        <div className="text-center py-14 text-subtle-foreground bg-muted rounded-2xl border border-dashed border-border">
          <Users className="w-8 h-8 mx-auto mb-2.5 opacity-40" />
          <div className="text-sm font-semibold">
            {searchQuery ? "ไม่พบนักเรียนที่ตรงกับคำค้นหา" : "ไม่มีข้อมูลนักเรียนในกลุ่มนี้"}
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer border-0 bg-transparent"
            >
              ล้างคำค้นหา
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-[var(--surface-card)] rounded-xl border border-[var(--border-hairline)] overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[var(--surface-canvas)]">
                <tr className="border-b border-[var(--border-hairline)] lbl">
                  <th className="py-3 px-4 w-24 text-center">เลขที่</th>
                  <th className="py-3 px-4 w-36">รหัสนักเรียน</th>
                  <th className="py-3 px-4">ชื่อ-สกุล</th>
                  <th className="py-3 px-4 w-24 text-center">เพศ</th>
                  <th className="py-3 px-4 w-36">ห้องเรียน</th>
                  <th className="py-3 px-4 w-44 text-center">สถานะ</th>
                  <th className="py-3 px-4 w-28 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {paginatedStudents.map((s) => {
                  const roomName = s.classroom_id ? classroomMap.get(s.classroom_id) : undefined;
                  const isSelected = selectedStudent?.id === s.id;
                  return (
                    <tr
                      key={s.id}
                      className={`h-12 transition-colors ${
                        isSelected ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      <td className="py-2 px-4 text-center">
                        <input
                          type="number"
                          aria-label={`เลขที่ของ ${s.name}`}
                          className="w-14 px-2 py-1 border border-[var(--border-hairline)] rounded-lg text-center text-sm font-semibold text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)] transition-colors bg-[var(--surface-card)] hover:bg-[var(--surface-2)] tabular-nums"
                          value={s.student_number ?? ""}
                          placeholder="-"
                          onChange={(e) => handleNumberChange(s.id, e.target.value)}
                          onBlur={(e) => handleUpdateStudentNumber(s.id, e.target.value)}
                        />
                      </td>
                      <td className="py-2 px-4 font-semibold text-sm text-[var(--accent)] tabular-nums">
                        {s.student_id}
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-foreground">
                        <button
                          type="button"
                          onClick={() => openStudentDrawer(s, "view")}
                          className="text-left font-semibold text-[var(--ink)] hover:text-[var(--accent)] hover:underline cursor-pointer border-0 bg-transparent p-0"
                        >
                          {s.name}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <GenderBadge gender={s.gender} />
                      </td>
                      <td className="py-3 px-4">
                        {roomName ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-muted text-foreground text-xs font-semibold">
                            {roomName}
                          </span>
                        ) : (
                          <span className="text-xs text-subtle-foreground">ยังไม่ระบุ</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderStatusControl(s)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <PermissionGate permission="students.edit">
                          <button
                            type="button"
                            onClick={() => openStudentDrawer(s, "edit")}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-foreground bg-muted/80 hover:bg-muted border border-border/60 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            แก้ไข
                          </button>
                        </PermissionGate>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2.5 animate-fade-in-up">
            {paginatedStudents.map((s) => {
              const roomName = s.classroom_id ? classroomMap.get(s.classroom_id) : undefined;
              return (
                <div
                  key={s.id}
                  className="bg-card rounded-2xl border border-border p-3.5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <input
                        type="number"
                        aria-label={`เลขที่ของ ${s.name}`}
                        placeholder="#"
                        className="w-12 px-1.5 py-1.5 border border-border rounded-lg text-center text-xs font-bold text-foreground focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all bg-muted/40 shrink-0 tabular-nums"
                        value={s.student_number ?? ""}
                        onChange={(e) => handleNumberChange(s.id, e.target.value)}
                        onBlur={(e) => handleUpdateStudentNumber(s.id, e.target.value)}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-foreground truncate">
                          {s.name}
                        </div>
                        <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5 flex items-center gap-2">
                          <span>{s.student_id}</span>
                          <GenderBadge gender={s.gender} />
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {renderStatusControl(s)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
                    {roomName ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-muted text-foreground text-xs font-semibold">
                        {roomName}
                      </span>
                    ) : (
                      <span className="text-xs text-subtle-foreground">ยังไม่ระบุชั้นเรียน</span>
                    )}

                    <PermissionGate permission="students.edit">
                      <button
                        type="button"
                        onClick={() => openStudentDrawer(s, "edit")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground bg-muted/80 hover:bg-muted border border-border/60 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        แก้ไข
                      </button>
                    </PermissionGate>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4">
            <PaginationBar
              totalItems={totalItems}
              currentPage={currentPage}
              totalPages={totalPages}
              perPage={perPage}
              onPageChange={setCurrentPage}
              onPerPageChange={setPerPage}
              unitLabel="คน"
            />
          </div>
        </>
      )}

      {/* Student Detail / Edit Drawer */}
      <Drawer
        open={Boolean(selectedStudent)}
        onClose={() => !savingStudent && setSelectedStudent(null)}
        title={
          drawerMode === "edit"
            ? "แก้ไขข้อมูลนักเรียน"
            : selectedStudent?.name || ""
        }
        subtitle={
          selectedStudent
            ? `รหัส ${selectedStudent.student_id}${selectedStudent.student_number ? ` · เลขที่ ${selectedStudent.student_number}` : ""}`
            : undefined
        }
        footer={
          selectedStudent &&
          (drawerMode === "edit" ? (
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="secondary"
                onClick={() => setDrawerMode("view")}
                disabled={savingStudent}
              >
                ย้อนกลับ
              </Button>
              <Button
                variant="primary"
                loading={savingStudent}
                onClick={handleSaveStudentDrawer}
              >
                บันทึก
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-2 w-full">
              {onViewStudentScores && (
                <Button
                  variant="secondary"
                  icon={<BarChart3 className="w-4 h-4" />}
                  onClick={() => {
                    const target = selectedStudent;
                    setSelectedStudent(null);
                    onViewStudentScores(target);
                  }}
                >
                  ดูผลการเรียน
                </Button>
              )}
              <PermissionGate permission="students.edit">
                <Button
                  variant="primary"
                  icon={<Pencil className="w-4 h-4" />}
                  onClick={() => openStudentDrawer(selectedStudent, "edit")}
                >
                  แก้ไข / ย้ายห้อง
                </Button>
              </PermissionGate>
            </div>
          ))
        }
      >
        {selectedStudent &&
          (drawerMode === "edit" ? (
            <div className="space-y-4">
              {editError && (
                <div className="p-3 rounded-lg bg-[var(--status-danger-soft)] text-[var(--status-danger)] text-xs font-semibold">
                  {editError}
                </div>
              )}

              <div>
                <label htmlFor="drawer-student-id" className="lbl block mb-1.5">
                  รหัสนักเรียน (Student ID) <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  id="drawer-student-id"
                  type="text"
                  value={editStudentId}
                  onChange={(e) => setEditStudentId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm font-mono text-[var(--ink)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>

              <div>
                <label htmlFor="drawer-student-name" className="lbl block mb-1.5">
                  ชื่อ-นามสกุล <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  id="drawer-student-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>

              <div>
                <label htmlFor="drawer-student-gender" className="lbl block mb-1.5">
                  เพศ
                </label>
                <select
                  id="drawer-student-gender"
                  value={editGender}
                  onChange={(e) =>
                    setEditGender(e.target.value as "" | "male" | "female")
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                >
                  <option value="">-- ไม่ระบุ --</option>
                  <option value="male">ชาย</option>
                  <option value="female">หญิง</option>
                </select>
              </div>

              <div>
                <label htmlFor="drawer-student-classroom" className="lbl block mb-1.5">
                  ชั้นเรียน
                </label>
                <select
                  id="drawer-student-classroom"
                  value={editClassroomId}
                  onChange={(e) => setEditClassroomId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                >
                  <option value="">-- ไม่มีชั้นเรียน --</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">รหัสนักเรียน</div>
                  <div className="text-sm font-mono font-semibold text-[var(--ink)]">
                    {selectedStudent.student_id}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">เลขที่</div>
                  <div className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                    {selectedStudent.student_number ?? "-"}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">เพศ</div>
                  <div className="mt-0.5">
                    <GenderBadge gender={selectedStudent.gender} />
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">ห้องเรียน</div>
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    {(selectedStudent.classroom_id &&
                      classroomMap.get(selectedStudent.classroom_id)) ||
                      "ยังไม่ระบุ"}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-between">
                <span className="lbl">สถานะปัจจุบัน</span>
                <StatusBadge student={selectedStudent} />
              </div>
            </div>
          ))}
      </Drawer>
    </div>
  );
}
