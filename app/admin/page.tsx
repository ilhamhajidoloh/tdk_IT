"use client";

import { useEffect, useState, useRef, Suspense, type ReactNode, useMemo } from "react";
import { useAuth } from "../lib/useAuth";
import * as XLSX from "xlsx";
import ChatWidget from "../components/ChatWidget";

import { useRouter, useSearchParams } from "next/navigation";
import Swal from "sweetalert2";
import { formatThaiDate } from "../lib/format";
import { getClassroomName } from "../lib/classroom";

import {
  DBUser,
  DBStudent,
  DBClassroom,
  DBSubject,
  DBGrade,
  SchedulePeriod,
  ScheduleEntry,
  Tab,
  RankingRow,
  GradeStatusRow,
  SystemSetting,
  EvaluationTopic,
  EvaluationSummaryRow,
  ALL_DAYS,
} from "./components/types";
import { RWT_TOPICS, isEvaluationTermOpen, getTopicNameLabel, getRwtTopicLabel, getRwtTopicCombinedLabel, getRatingLabel } from "../lib/evaluation";
import { resolveTeacherColor } from "../lib/teacherColor";
import CopySubjectsModal from "./components/modals/CopySubjectsModal";
import CopyClassroomsModal from "./components/modals/CopyClassroomsModal";
import AssignStudentsModal from "./components/modals/AssignStudentsModal";
import UserModal from "./components/modals/UserModal";
import HomeroomTeacherModal from "./components/modals/HomeroomTeacherModal";
import SubjectModal from "./components/modals/SubjectModal";
import StudentDetailModal from "./components/modals/StudentDetailModal";
import SubjectsTab from "./components/tabs/SubjectsTab";
import StudentsTab from "./components/tabs/StudentsTab";
import ClassroomsTab from "./components/tabs/ClassroomsTab";
import UsersTab from "./components/tabs/UsersTab";
import ScheduleTab from "./components/tabs/ScheduleTab";
import GradeStatusTab from "./components/tabs/GradeStatusTab";
import StudentScoresTab from "./components/tabs/StudentScoresTab";
import RankingsTab from "./components/tabs/RankingsTab";
import YearlyAverageTab from "./components/tabs/YearlyAverageTab";
import ExportGradesTab from "./components/tabs/ExportGradesTab";
import ExamSignaturesTab from "./components/tabs/ExamSignaturesTab";
import SettingsTab from "./components/tabs/SettingsTab";
import DashboardTab from "./components/tabs/DashboardTab";
import DutyTab from "./components/tabs/DutyTab";
import EvaluationsTab from "./components/tabs/EvaluationsTab";
import CorrespondenceTab from "../components/CorrespondenceTab";
import AchievementTab from "./components/tabs/AchievementTab";
import AnalyticsDashboardTab from "./components/tabs/AnalyticsDashboardTab";
import CoAdminsTab from "./components/tabs/CoAdminsTab";
import CalendarTab from "./components/tabs/CalendarTab";
import PermissionBanner from "./components/PermissionBanner";
import { usePermissions } from "../lib/hooks/usePermissions";
import AdminSidebar from "./components/AdminSidebar";
import AdminHeader from "./components/AdminHeader";
import SchoolSelector from "./components/SchoolSelector";
import SchoolLoadingScreen from "../components/SchoolLoadingScreen";

const NAV_ITEMS: { key: Tab; label: string; sub: string; icon: string }[] = [
  { key: "dashboard", label: "แดชบอร์ด", sub: "Dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1h3a1 1 0 001-1V10" },
  { key: "analytics", label: "สถิติ & วิเคราะห์", sub: "Analytics", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
  { key: "users", label: "จัดการผู้ใช้งาน", sub: "Users", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" },
  { key: "classrooms", label: "จัดการชั้นเรียน", sub: "Classrooms", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16M4 21h16M9 7h1m4 0h1m-6 4h1m4 0h1m-5 9v-4a1 1 0 011-1h1a1 1 0 011 1v4" },
  { key: "students", label: "จัดการนักเรียน", sub: "Students", icon: "M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" },
  { key: "subjects", label: "จัดการวิชาเรียน", sub: "Subjects", icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" },
  { key: "schedule", label: "ตารางเรียน", sub: "Schedule", icon: "M8 7V3m8 4V3M4 11h16M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" },
  { key: "grade-status", label: "สถานะคะแนน", sub: "Grade Status", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
  { key: "student-scores", label: "ดูคะแนนนักเรียน", sub: "Student Scores", icon: "M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" },
  { key: "rankings", label: "อันดับผลการเรียน", sub: "Rankings", icon: "M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" },
  { key: "yearly-average", label: "เฉลี่ยรวมทั้งปี", sub: "Yearly Average", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  { key: "export-grades", label: "ส่งออกไฟล์เกรด", sub: "Export Grades", icon: "M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" },
  { key: "exam-signatures", label: "ใบเซ็นชื่อห้องสอบ", sub: "Exam Signatures", icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 01-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138z" },
  { key: "evaluations", label: "ประเมินคุณลักษณะ", sub: "Evaluations", icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" },
  { key: "settings", label: "ตั้งค่าระบบ", sub: "Settings", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z" },
  { key: "duty", label: "หน้าแรก & เวรประจำวัน", sub: "Home & Duty", icon: "M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2" },
  { key: "books", label: "หนังสือรับ-ส่ง", sub: "Correspondence", icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" },
  { key: "achievement", label: "รายงานผลสัมฤทธิ์", sub: "Achievement Matrix", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
  { key: "co-admins", label: "จัดการ Co-admin", sub: "Co-admins", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
  { key: "calendar", label: "ปฏิทินประจำปี", sub: "Calendar", icon: "M8 7V3m8 4V3M4 11h16M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" },
];



function getScoreExportText(key: string, lang: "th" | "ms-rumi" | "ms-jawi") {
  const dict: Record<string, { th: string; rumi: string; jawi: string }> = {
    "เฉลี่ยทั้งปี": { th: "เฉลี่ยทั้งปี", rumi: "Purata Setahun", jawi: "ڤوراتا ستاهون" },
    "รายงานสรุปผลการเรียนประจำชั้นเรียน": {
      th: "รายงานสรุปผลการเรียนประจำชั้นเรียน",
      rumi: "Laporan Keputusan Peperiksaan Mengikut Kelas",
      jawi: "لاڤورن كڤوتوسن ڤڤريقسان مڠيكوت كلس"
    },
    "ใบรายงานผลการเรียนรายบุคคล": {
      th: "ใบรายงานผลการเรียนรายบุคคล",
      rumi: "Laporan Natijah Peperiksaan Seseorang",
      jawi: "بورڠ لاڤوران نتيجة ڤڤريقسأن سسؤرڠ"
    },
    "ชั้นเรียน": { th: "ชั้นเรียน", rumi: "Kelas", jawi: "كلس" },
    "ชั้น": { th: "ชั้น", rumi: "Kelas", jawi: "كلس" },
    "ปีการศึกษา": { th: "ปีการศึกษา", rumi: "Tahun Pengajian", jawi: "تاهون ڤڠاجين" },
    "ภาคเรียนที่": { th: "ภาคเรียนที่", rumi: "Penggal", jawi: "ڤڠگل" },
    "จำนวนนักเรียนทั้งหมด:": { th: "จำนวนนักเรียนทั้งหมด:", rumi: "Jumlah Murid:", jawi: "جومله موريد:" },
    "คน": { th: "คน", rumi: "orang", jawi: "اورڠ" },
    "จำนวนวิชาที่ส่งออก:": { th: "จำนวนวิชาที่ส่งออก:", rumi: "Jumlah Subjek:", jawi: "جومله ڤلاجران:" },
    "วิชา": { th: "วิชา", rumi: "subjek", jawi: "ڤلاجران" },
    "วันที่ออกรายงาน:": { th: "วันที่ออกรายงาน:", rumi: "Tarikh Dikeluarkan:", jawi: "تاريخ دكلواركن:" },
    "ลำดับ": { th: "ลำดับ", rumi: "Bil.", jawi: "بيلاڠن" },
    "รหัสประจำตัว": { th: "รหัสประจำตัว", rumi: "No. ID", jawi: "نمبر اءي-دي" },
    "ชื่อ - นามสกุล": { th: "ชื่อ - นามสกุล", rumi: "Nama Murid", jawi: "نام ڤلاجر" },
    "เลขที่": { th: "เลขที่", rumi: "No.", jawi: "نمبر" },
    "ประเภท": { th: "ประเภท", rumi: "Kategori", jawi: "كاتڬوري" },
    "หน่วยกิต": { th: "หน่วยกิต", rumi: "Jam Kredit", jawi: "جم كريديت" },
    "นก.": { th: "นก.", rumi: "kredit", jawi: "كريديت" },
    "คะแนนเก็บ": { th: "คะแนนเก็บ", rumi: "Kerja Kursus", jawi: "مركة كڬياتن" },
    "คะแนนสอบ": { th: "คะแนนสอบ", rumi: "Peperiksaan", jawi: "مركة ڤڤريقسأن" },
    "คะแนนรวม": { th: "คะแนนรวม", rumi: "Jumlah Markah", jawi: "مركة سموا" },
    "รวมคะแนน": { th: "รวมคะแนน", rumi: "Jumlah Markah", jawi: "مركة سموا" },
    "เกรด": { th: "เกรด", rumi: "Gred", jawi: "ڬريد" },
    "เฉลี่ย %": { th: "เฉลี่ย %", rumi: "Peratus %", jawi: "ڤراتوس %" },
    "เกรดเฉลี่ย (GPA)": { th: "เกรดเฉลี่ย (GPA)", rumi: "Purata Gred (GPA)", jawi: "ڤوراتا ڬريد (GPA)" },
    "GPA": { th: "GPA", rumi: "GPA", jawi: "GPA" },
    "อันดับ": { th: "อันดับ", rumi: "Kedudukan", jawi: "كدودوقن" },
    "อันดับในห้องเรียน": { th: "อันดับในห้องเรียน", rumi: "Kedudukan Dalam Kelas", jawi: "كدودوقن دالم كلس" },
    "อันดับในโรงเรียน": { th: "อันดับในโรงเรียน", rumi: "Kedudukan Dalam Sekolah", jawi: "كدودوقن دالم سكوله" },
    "อันดับที่": { th: "อันดับที่", rumi: "Ke-", jawi: "ك-" },
    "วิชาหลัก": { th: "วิชาหลัก", rumi: "Subjek Teras", jawi: "ڤلاجران ت رس" },
    "กิจกรรม": { th: "กิจกรรม", rumi: "Aktiviti", jawi: "اكتيۏيتي" },
    "ผ.": { th: "ผ.", rumi: "L", jawi: "ل" },
    "มผ.": { th: "มผ.", rumi: "G", jawi: "ڬ" },
    "ผ่าน": { th: "ผ่าน", rumi: "Lulus", jawi: "لولوس" },
    "ไม่ผ่าน": { th: "ไม่ผ่าน", rumi: "Gagal", jawi: "ڬاڬل" },
    "คะแนนรวมวิชาหลัก": { th: "คะแนนรวมวิชาหลัก", rumi: "Jumlah Markah Teras", jawi: "مركة سموا ت رس" },
    "คะแนนรวมของแต่ละวิชา": { th: "คะแนนรวมของแต่ละวิชา", rumi: "Jumlah Markah Setiap Subjek", jawi: "مركة سموا ستياڤ ڤلاجران" },
    "คะแนนรวมทั้งหมด": {
      th: "คะแนนรวมทั้งหมด",
      rumi: "Jumlah Keseluruhan",
      jawi: "جومله كسولوروهن"
    },
    "คิดเป็นร้อยละ": { th: "คิดเป็นร้อยละ", rumi: "Peratusan", jawi: "ڤراتوسن" },
    "ครูประจำชั้น": { th: "ครูประจำชั้น", rumi: "Guru Kelas", jawi: "ڬورو كلس" },
    "หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ": {
      th: "หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ",
      rumi: "Guru Penolong Kanan / Pengetua",
      jawi: "كتوابهاڬين ڤلاجران"
    },
    "พิมพ์ / บันทึก PDF": { th: "พิมพ์ / บันทึก PDF", rumi: "Cetak / Simpan PDF", jawi: "چيتق / سيمڤن PDF" },
    "คุณลักษณะอันพึงประสงค์": { th: "คุณลักษณะอันพึงประสงค์", rumi: "Sifat-Sifat Yang Diingini", jawi: "سيفت٢ يڠ دايڠيني" },
    "การอ่าน คิดวิเคราะห์ และเขียน": { th: "การอ่าน คิดวิเคราะห์ และเขียน", rumi: "Membaca, Analisis dan Menulis", jawi: "ممباچ، اناليسيس دان منوليس" },
    "หัวข้อ": { th: "หัวข้อ", rumi: "Topik", jawi: "توڤيق" },
    "ผลการประเมิน": { th: "ผลการประเมิน", rumi: "Keputusan Penilaian", jawi: "کڤوتوسن ڤنيلاين" },
    "ขนาดตัวอักษร": { th: "ขนาดตัวอักษร", rumi: "Saiz Fon", jawi: "سايز فون" },
  };

  if (lang === "ms-rumi") return dict[key]?.rumi || key;
  if (lang === "ms-jawi") return dict[key]?.jawi || key;
  return dict[key]?.th || key;
}



function LoadingScreen({ title, subtitle, schoolKey }: { title: string; subtitle?: string; schoolKey?: string | null }) {
  return <SchoolLoadingScreen title={title} subtitle={subtitle} schoolKey={schoolKey} />;
}

function TabLoadingState() {
  return (
    <div className="min-h-[500px] flex flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="h-10 w-10 rounded-full border-4 border-indigo-200 border-t-indigo-600 animate-spin" />
      <div>
        <p className="font-bold text-foreground">กำลังโหลดข้อมูลแท็บนี้...</p>
        <p className="mt-1 text-sm text-muted-foreground">โปรดรอสักครู่ ระบบจะแสดงข้อมูลทันทีเมื่อโหลดเสร็จ</p>
      </div>
    </div>
  );
}

function AdminPortalContent() {
  const [users, setUsers] = useState<DBUser[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [classrooms, setClassrooms] = useState<{ id: string; name: string; setting_id?: number; homeroom_teacher_ids?: string[]; homeroom_teacher_names?: string[] }[]>([]);
  const [selectedClassroomIds, setSelectedClassroomIds] = useState<string[]>([]);
  const [selectedSettingId, setSelectedSettingId] = useState<number | null>(null);
  const [students, setStudents] = useState<DBStudent[]>([]);
  const [subjectsList, setSubjectsList] = useState<DBSubject[]>([]);
  const [selectedSubjectSettingId, setSelectedSubjectSettingId] = useState<number | null>(null);
  const [subjectClassrooms, setSubjectClassrooms] = useState<{ id: string; name: string }[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [userSubTab, setUserSubTab] = useState<"all" | "admin" | "teacher" | "student">("all");
  const [userCurrentPage, setUserCurrentPage] = useState(1);
  const [usersPerPage, setUsersPerPage] = useState(5);

  useEffect(() => {
    setUserCurrentPage(1);
  }, [userSubTab]);
  const [isClient, setIsClient] = useState(false);
  const [initialDataLoading, setInitialDataLoading] = useState(true);
  const [activeTabLoading, setActiveTabLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const classroomFileInputRef = useRef<HTMLInputElement>(null);
  const autoFixedScheduleEntries = useRef<Set<string>>(new Set());
  const hasHandledAccessFailure = useRef(false);
  const classroomsRequestRef = useRef(0);
  const studentsRequestRef = useRef(0);
  const subjectClassroomsRequestRef = useRef(0);
  const scoresRequestRef = useRef(0);
  const evaluationsRequestRef = useRef(0);
  const [adminYear, setAdminYear] = useState("2568");
  const [adminTerm, setAdminTerm] = useState("1");
  const [startDate, setStartDate] = useState("2026-05-01");
  const [endDate, setEndDate] = useState("2026-10-10");
  const [isGradingActive, setIsGradingActive] = useState(true);
  const [settingsList, setSettingsList] = useState<any[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user: adminUser, loading, logout, token, update } = useAuth();
  const { isFullAdmin, isCoAdmin, canAccessAdmin, hasPermission, hasAnyPermission } = usePermissions();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [schoolEnabledModules, setSchoolEnabledModules] = useState<{
    news?: boolean;
    duty?: boolean;
    attendance?: boolean;
    evaluations?: boolean;
    correspondence?: boolean;
    grades?: boolean;
    schedule?: boolean;
  }>({
    news: true,
    duty: true,
    attendance: true,
    evaluations: true,
    correspondence: true,
    grades: true,
    schedule: true,
  });

  useEffect(() => {
    const schoolIdFromUrl = searchParams.get("schoolId") || searchParams.get("school_id");
    if (schoolIdFromUrl) {
      setSelectedSchoolId(schoolIdFromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    const schoolTarget =
      selectedSchoolId ||
      searchParams.get("schoolId") ||
      searchParams.get("school_id") ||
      searchParams.get("school") ||
      (adminUser as any)?.school_id ||
      (adminUser as any)?.subdomain;

    if (!schoolTarget) return;

    fetch(`/api/public/schools/${encodeURIComponent(schoolTarget)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.enabled_modules) {
          setSchoolEnabledModules(data.enabled_modules);
        }
      })
      .catch(() => {});
  }, [searchParams, adminUser, selectedSchoolId]);

  const isTabPermitted = (tabKey: Tab): boolean => {
    if (isFullAdmin) return true;
    switch (tabKey) {
      case "dashboard":
        return hasPermission("analytics.view") || canAccessAdmin;
      case "analytics":
        return hasPermission("analytics.view");
      case "users":
        return hasPermission("users.view");
      case "classrooms":
        return hasPermission("classrooms.view");
      case "students":
        return hasPermission("students.view");
      case "subjects":
        return hasPermission("subjects.view");
      case "schedule":
        return hasPermission("schedules.view");
      case "grade-status":
      case "student-scores":
        return hasPermission("scores.view");
      case "evaluations":
        return hasAnyPermission("scores.evaluations", "scores.view");
      case "rankings":
      case "yearly-average":
      case "achievement":
        return hasAnyPermission("scores.rankings", "scores.reports", "scores.view");
      case "export-grades":
        return hasAnyPermission("scores.reports", "scores.view");
      case "exam-signatures":
        return hasAnyPermission("students.view", "classrooms.view");
      case "duty":
        return hasAnyPermission("duties.view", "news.view");
      case "books":
        return hasPermission("correspondence.view");
      case "settings":
        return hasPermission("settings.view");
      case "co-admins":
        return isFullAdmin;
      case "calendar":
        return isFullAdmin;
      default:
        return false;
    }
  };

  const filteredNavItems = NAV_ITEMS.map((item) => {
    if (item.key === "duty") {
      if (schoolEnabledModules.news !== false && schoolEnabledModules.duty === false) {
        return { ...item, label: "ข่าวประชาสัมพันธ์", sub: "News & Announcements" };
      }
      if (schoolEnabledModules.news === false && schoolEnabledModules.duty !== false) {
        return { ...item, label: "จัดตารางเวรครู-แม่ครัว", sub: "Duty Schedules" };
      }
    }
    return item;
  }).filter((item) => {
    if (!isTabPermitted(item.key)) return false;
    if (item.key === "schedule" && schoolEnabledModules.schedule === false) return false;
    if (
      ["grade-status", "student-scores", "rankings", "yearly-average", "export-grades", "achievement"].includes(item.key) &&
      schoolEnabledModules.grades === false
    ) {
      return false;
    }
    if (item.key === "evaluations" && schoolEnabledModules.evaluations === false) return false;
    if (item.key === "duty" && schoolEnabledModules.duty === false && schoolEnabledModules.news === false) return false;
    if (item.key === "books" && schoolEnabledModules.correspondence === false) return false;
    return true;
  });

  useEffect(() => {
    const isCurrentTabDisabled =
      !isTabPermitted(activeTab) ||
      (activeTab === "schedule" && schoolEnabledModules.schedule === false) ||
      (activeTab === "evaluations" && schoolEnabledModules.evaluations === false) ||
      (activeTab === "duty" && schoolEnabledModules.duty === false && schoolEnabledModules.news === false) ||
      (activeTab === "books" && schoolEnabledModules.correspondence === false) ||
      (["grade-status", "student-scores", "rankings", "yearly-average", "export-grades", "achievement"].includes(activeTab) && schoolEnabledModules.grades === false);

    if (isCurrentTabDisabled && filteredNavItems.length > 0) {
      setActiveTab(filteredNavItems[0].key);
    }
  }, [activeTab, schoolEnabledModules, isFullAdmin, isCoAdmin, filteredNavItems]);

  // Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editingUser, setEditingUser] = useState<DBUser | null>(null);

  // Computed Properties for Schedule
  const activeSettingObj = settingsList.find(s => s.id === selectedSubjectSettingId);
  const activeDaysConfig = Array.isArray(activeSettingObj?.schedule_days) ? activeSettingObj.schedule_days : [1, 2, 3, 4, 5];
  const ACTIVE_DAYS = ALL_DAYS.filter(d => activeDaysConfig.includes(d.value));

  // Form State
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "teacher" | "admin" | "super_admin">("student");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [isClerical, setIsClerical] = useState(false);
  const [teacherColor, setTeacherColor] = useState<string>("#1d4ed8");
  const [validationError, setValidationError] = useState("");
  const [homeroomTeacherClassroom, setHomeroomTeacherClassroom] = useState<DBClassroom | null>(null);

  // Subject Modal State
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [subjectModalMode, setSubjectModalMode] = useState<"add" | "edit">("add");
  const [editingSubject, setEditingSubject] = useState<DBSubject | null>(null);

  // Subject Form State
  const [subjectName, setSubjectName] = useState("");
  const [subjectTeacherIds, setSubjectTeacherIds] = useState<string[]>([]);
  const [subjectClassroomIds, setSubjectClassroomIds] = useState<string[]>([]);
  const [scoreDisabledClassroomIds, setScoreDisabledClassroomIds] = useState<string[]>([]);
  const [subjectSettingId, setSubjectSettingId] = useState<number | null>(null);
  const [subjectMidtermMax, setSubjectMidtermMax] = useState<number>(50);
  const [subjectFinalMax, setSubjectFinalMax] = useState<number>(50);
  const [subjectType, setSubjectType] = useState<"main" | "activity">("main");
  const [subjectHasScore, setSubjectHasScore] = useState<boolean>(true);
  const [subjectCreditHours, setSubjectCreditHours] = useState<number>(1);

  // Schedule State
  const [schedulePeriods, setSchedulePeriods] = useState<SchedulePeriod[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<ScheduleEntry[]>([]);
  const [scheduleClassroomId, setScheduleClassroomId] = useState("");
  const [exportLanguage, setExportLanguage] = useState<"th" | "ms-rumi" | "ms-jawi">("th");

  // Assign Students State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [targetClassroom, setTargetClassroom] = useState<{ id: string; name: string } | null>(null);
  const [selectedStudentsForAssign, setSelectedStudentsForAssign] = useState<string[]>([]);
  const [searchAssignStudent, setSearchAssignStudent] = useState("");
  const [studentFilterClassroomId, setStudentFilterClassroomId] = useState<string>("unassigned");
  const filteredStudents = useMemo(() => {
    if (studentFilterClassroomId === "all") return students;
    if (studentFilterClassroomId === "unassigned") return students.filter(s => !s.classroom_id);
    return students.filter(s => s.classroom_id === studentFilterClassroomId);
  }, [students, studentFilterClassroomId]);

  // Rankings State
  const [rankingsData, setRankingsData] = useState<RankingRow[]>([]);
  const [rankingsSettingId, setRankingsSettingId] = useState<number | null>(null);
  const [rankingsLoading, setRankingsLoading] = useState(false);
  const [rankingsClassroomFilter, setRankingsClassroomFilter] = useState<string>("all");
  const [rankingsIncludeActivityScores, setRankingsIncludeActivityScores] = useState(false);

  // Student Scores State
  const [scoresSettingId, setScoresSettingId] = useState<number | null>(null);
  const [scoresLoading, setScoresLoading] = useState(false);
  const [scoresStudents, setScoresStudents] = useState<DBStudent[]>([]);
  const [scoresSubjects, setScoresSubjects] = useState<DBSubject[]>([]);
  const [scoresGrades, setScoresGrades] = useState<DBGrade[]>([]);
  const [scoresClassrooms, setScoresClassrooms] = useState<{ id: string; name: string }[]>([]);
  const [scoresViewMode, setScoresViewMode] = useState<"classroom" | "individual">("classroom");
  const [scoresClassroomId, setScoresClassroomId] = useState<string>("");
  const [scoresSelectedStudentId, setScoresSelectedStudentId] = useState<string>("");

  // Evaluations State (คุณลักษณะอันพึงประสงค์ / อ่าน คิดวิเคราะห์ เขียน)
  const [evalTopics, setEvalTopics] = useState<EvaluationTopic[]>([]);
  const [evalSettingId, setEvalSettingId] = useState<number | null>(null);
  const [evalClassroomId, setEvalClassroomId] = useState<string>("");
  const [evalClassrooms, setEvalClassrooms] = useState<{ id: string; name: string }[]>([]);
  const [evalStudents, setEvalStudents] = useState<DBStudent[]>([]);
  const [evalSummary, setEvalSummary] = useState<EvaluationSummaryRow[]>([]);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalTopicForm, setEvalTopicForm] = useState({ name_th: "", name_rumi: "", name_jawi: "" });
  const [evalSavingTopic, setEvalSavingTopic] = useState(false);

  // Yearly Average State
  const [yearlyAvgData, setYearlyAvgData] = useState<RankingRow[]>([]);
  const [yearlyAvgSubjects, setYearlyAvgSubjects] = useState<DBSubject[]>([]);
  const [yearlyAvgGrades, setYearlyAvgGrades] = useState<DBGrade[]>([]);
  const [yearlyAvgSettingId, setYearlyAvgSettingId] = useState<number | null>(null);
  const [yearlyAvgLoading, setYearlyAvgLoading] = useState(false);
  const [yearlyAvgAvailable, setYearlyAvgAvailable] = useState(false);
  const [yearlyAvgReason, setYearlyAvgReason] = useState("");
  const [yearlyAvgClassroomFilter, setYearlyAvgClassroomFilter] = useState<string>("all");

  // Grade Status State
  const [gradeStatusData, setGradeStatusData] = useState<GradeStatusRow[]>([]);
  const [gradeStatusSettingId, setGradeStatusSettingId] = useState<number | null>(null);
  const [gradeStatusSubTab, setGradeStatusSubTab] = useState<"summary" | "detail">("summary");
  const [gradeStatusLoading, setGradeStatusLoading] = useState(false);
  const [selectedGradeStatusSubject, setSelectedGradeStatusSubject] = useState<string>("");
  const [studentDetailModal, setStudentDetailModal] = useState<{
    open: boolean;
    subjectName: string;
    classroomName: string;
    teacherName: string;
    midtermMax: number;
    finalMax: number;
    students: { id: string; student_name: string; student_id: string; student_number: number | null; midterm_score: number | null; final_score: number | null }[];
    loading: boolean;
  }>({ open: false, subjectName: "", classroomName: "", teacherName: "", midtermMax: 50, finalMax: 50, students: [], loading: false });

  // Copy Classrooms State
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [copySourceSettingId, setCopySourceSettingId] = useState<string | number | null>(null);
  const [copyTargetSettingId, setCopyTargetSettingId] = useState<string | number | null>(null);
  const [sourceClassrooms, setSourceClassrooms] = useState<{ id: string; name: string; name_thai?: string | null; name_rumi?: string | null; name_jawi?: string | null }[]>([]);
  const [copyClassroomsMap, setCopyClassroomsMap] = useState<Record<string, { selected: boolean; newName: string; nameThai: string; nameRumi: string; nameJawi: string; moveStudents: boolean }>>({});

  // Copy Subjects State
  const [isCopySubjectsModalOpen, setIsCopySubjectsModalOpen] = useState(false);
  const [copySubjectsSourceId, setCopySubjectsSourceId] = useState<string | number | null>(null);
  const [copySubjectsTargetId, setCopySubjectsTargetId] = useState<string | number | null>(null);
  const [sourceSubjects, setSourceSubjects] = useState<DBSubject[]>([]);
  const [copySubjectsSelected, setCopySubjectsSelected] = useState<Record<string, boolean>>({});

  // Calendar Events State
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);

  // Export Classroom & Individual Scores State
  const [exportMode, setExportMode] = useState<"classroom" | "individual">("classroom");
  const [exportType, setExportType] = useState<"term" | "yearly">("term");
  const [exportSettingId, setExportSettingId] = useState<number | string | null>(null);
  const [exportClassroomId, setExportClassroomId] = useState<string>("");
  const [exportStudentId, setExportStudentId] = useState<string>("all");
  const [includeActivitySubjects, setIncludeActivitySubjects] = useState<boolean>(false);
  const [exportSumActivityScores, setExportSumActivityScores] = useState<boolean>(false);
  const [exportSubjectList, setExportSubjectList] = useState<DBSubject[]>([]);
  const [exportSelectedSubjectIds, setExportSelectedSubjectIds] = useState<string[]>([]);

  // Export Modal specific states to support changing term settings dynamically inside the modal
  const [exportStudents, setExportStudents] = useState<DBStudent[]>([]);
  const [exportSubjects, setExportSubjects] = useState<DBSubject[]>([]);
  const [exportClassrooms, setExportClassrooms] = useState<{ id: string; name: string; setting_id?: number | null; homeroom_teacher_ids?: string[]; homeroom_teacher_names?: string[] }[]>([]);
  const [exportGrades, setExportGrades] = useState<Array<{
    student_id: string;
    subject: string;
    midterm_score: number | null;
    final_score: number | null;
    term?: string;
  }>>([]);
  const [exportDataLoading, setExportDataLoading] = useState(false);

  const normalizeScoredExportSubject = (subject: DBSubject, fallbackSetting: SystemSetting): DBSubject | null => {
    const subjectSetting = settingsList.find(s => String(s.id) === String(subject.setting_id)) || fallbackSetting;
    const explicitMidtermMax = Number(subject.midterm_max_score ?? 0);
    const explicitFinalMax = Number(subject.final_max_score ?? 0);
    const midtermMax = subject.subject_type === "activity"
      ? explicitMidtermMax
      : Number(subject.midterm_max_score ?? subjectSetting.midterm_max_score ?? 50);
    const finalMax = subject.subject_type === "activity"
      ? explicitFinalMax
      : Number(subject.final_max_score ?? subjectSetting.final_max_score ?? 50);

    if (midtermMax + finalMax <= 0) return null;

    const disabledClassroomIds = new Set(subject.score_disabled_classroom_ids || []);
    return {
      ...subject,
      midterm_max_score: midtermMax,
      final_max_score: finalMax,
      classroom_ids: (subject.classroom_ids || []).filter(classroomId => !disabledClassroomIds.has(classroomId)),
      score_disabled_classroom_ids: [],
    };
  };

  useEffect(() => {
    if (!includeActivitySubjects) {
      setExportSumActivityScores(false);
    }
  }, [includeActivitySubjects]);

  // Default the term selection when landing on the Export Grades tab directly
  // (e.g. via the sidebar), since without a pre-selected value the <select> shows an
  // option that doesn't match state and the first change never fires onChange.
  // The classroom itself is intentionally left unset here — it gets picked once
  // exportClassrooms for this exact setting has actually loaded (see below), so it
  // never points at a classroom id that belongs to a different term.
  useEffect(() => {
    if (activeTab !== "export-grades" || exportSettingId !== null) return;
    const settingId = selectedSettingId || selectedSubjectSettingId || gradeStatusSettingId || (settingsList[0]?.id ?? null);
    if (settingId) {
      setExportSettingId(settingId);
    }
  }, [activeTab, exportSettingId, selectedSettingId, selectedSubjectSettingId, gradeStatusSettingId, settingsList]);

  // Load classrooms, students, subjects, and grades for the selected term in export tab
  useEffect(() => {
    if (activeTab !== "export-grades" || !exportSettingId || !token) {
      setExportStudents([]);
      setExportSubjects([]);
      setExportClassrooms([]);
      setExportGrades([]);
      setExportDataLoading(false);
      return;
    }

    const setting = settingsList.find(s => String(s.id) === String(exportSettingId));
    if (!setting) return;

    let cancelled = false;
    setExportDataLoading(true);

    if (exportType === "yearly") {
      const yearSettings = settingsList.filter(s => s.academic_year === setting.academic_year);
      const schoolParam = getSchoolParam();
      const termKeys = yearSettings.map(s => `${s.term}/${s.academic_year}`);

      const classroomsPromise = Promise.all(yearSettings.map(s =>
        fetch(`/api/classrooms?settingId=${s.id}${schoolParam}`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => res.ok ? res.json() : [])
      ));

      const studentsPromise = Promise.all(yearSettings.map(s =>
        fetch(`/api/students?settingId=${s.id}${schoolParam}`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => res.ok ? res.json() : [])
      ));

      const subjectsPromise = Promise.all(yearSettings.map(s =>
        fetch(`/api/subjects?settingId=${s.id}${schoolParam}`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => res.ok ? res.json() : [])
      ));

      const gradesPromise = Promise.all(termKeys.map(tk =>
        fetch(`/api/grades?term=${encodeURIComponent(tk)}${schoolParam}`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => res.ok ? res.json() : [])
      ));

      Promise.all([classroomsPromise, studentsPromise, subjectsPromise, gradesPromise])
        .then(([classroomsResults, studentsResults, subjectsResults, gradesResults]) => {
          if (cancelled) return;

          const flatClassrooms = classroomsResults.flat();
          const flatStudents = studentsResults.flat();
          const flatSubjects = subjectsResults.flat();
          const flatGrades: { student_id: string; subject: string; midterm_score: number | null; final_score: number | null; term?: string }[] = gradesResults.flat();

          // 1. Deduplicate classrooms by name & build id map for yearly normalization
          const uniqueClassrooms: typeof exportClassrooms = [];
          const seenNames = new Set<string>();
          const nameToPrimaryClassId = new Map<string, string>();
          const oldClassIdToPrimaryId = new Map<string, string>();

          flatClassrooms.forEach((c: any) => {
            if (!seenNames.has(c.name)) {
              seenNames.add(c.name);
              uniqueClassrooms.push(c);
              nameToPrimaryClassId.set(c.name, c.id);
            }
          });

          flatClassrooms.forEach((c: any) => {
            const primaryId = nameToPrimaryClassId.get(c.name);
            if (primaryId) {
              oldClassIdToPrimaryId.set(c.id, primaryId);
            }
          });

          // 2. Deduplicate students & normalize classroom_id
          const uniqueStudents: DBStudent[] = [];
          const seenStudentIds = new Set<string>();
          flatStudents.forEach((s: any) => {
            if (!seenStudentIds.has(s.student_id)) {
              seenStudentIds.add(s.student_id);
              const normalizedClassId = oldClassIdToPrimaryId.get(s.classroom_id) || s.classroom_id;
              uniqueStudents.push({
                ...s,
                classroom_id: normalizedClassId,
              });
            }
          });

          // 3. Keep only score-enabled subjects, then merge and normalize their
          // score-enabled classroom assignments across both terms.
          const normalizedSubjects = flatSubjects
            .map((subject: DBSubject) => normalizeScoredExportSubject(subject, setting))
            .filter((subject): subject is DBSubject => subject !== null);
          const mergedSubjects: DBSubject[] = [];
          const seenSubNames = new Set<string>();
          normalizedSubjects.forEach((sub: DBSubject) => {
            const nameKey = sub.name?.trim().toLowerCase();
            if (!seenSubNames.has(nameKey)) {
              seenSubNames.add(nameKey);
              const allClassrooms = normalizedSubjects
                .filter((s) => s.name?.trim().toLowerCase() === nameKey)
                .flatMap((s) => s.classroom_ids || [])
                .map((cid: string) => oldClassIdToPrimaryId.get(cid) || cid);
              mergedSubjects.push({
                ...sub,
                classroom_ids: Array.from(new Set(allClassrooms)),
                score_disabled_classroom_ids: [],
              });
            }
          });

          // 4. Keep classrooms that have students and at least one assigned,
          // score-enabled subject with a recorded score.
          const eligibleClassrooms = uniqueClassrooms.filter((c) => {
            const classStudents = uniqueStudents.filter((s) => s.classroom_id === c.id);
            if (classStudents.length === 0) return false;
            const classStudentIds = new Set(classStudents.map((s) => s.student_id));
            return mergedSubjects.some((subject) => {
              if (!subject.classroom_ids?.includes(c.id)) return false;
              const subjectName = subject.name?.trim().toLowerCase();
              return flatGrades.some((grade) =>
                classStudentIds.has(grade.student_id) &&
                grade.subject?.trim().toLowerCase() === subjectName &&
                (grade.midterm_score !== null || grade.final_score !== null)
              );
            });
          });

          setExportClassrooms(eligibleClassrooms);
          setExportStudents(uniqueStudents);
          setExportSubjects(mergedSubjects);
          setExportGrades(flatGrades);
          setExportClassroomId(prev => (eligibleClassrooms.some(c => c.id === prev) ? prev : (eligibleClassrooms[0]?.id || "")));
        })
        .catch(err => console.error("Failed to load yearly export data", err))
        .finally(() => {
          if (!cancelled) setExportDataLoading(false);
        });

    } else {
      const schoolParam = getSchoolParam();
      const termKey = `${setting.term}/${setting.academic_year}`;

      const classroomsPromise = fetch(`/api/classrooms?settingId=${exportSettingId}${schoolParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => res.ok ? res.json() : []);

      const studentsPromise = fetch(`/api/students?settingId=${exportSettingId}${schoolParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => res.ok ? res.json() : []);

      const subjectsPromise = fetch(`/api/subjects?settingId=${exportSettingId}${schoolParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => res.ok ? res.json() : []);

      const gradesPromise = fetch(`/api/grades?term=${encodeURIComponent(termKey)}${schoolParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => res.ok ? res.json() : []);

      Promise.all([classroomsPromise, studentsPromise, subjectsPromise, gradesPromise])
        .then(([classroomsData, studentsData, subjectsData, gradesData]) => {
          if (cancelled) return;

          const rawClassrooms = (Array.isArray(classroomsData) ? classroomsData : []) as typeof exportClassrooms;
          const rawStudents = (Array.isArray(studentsData) ? studentsData : []) as DBStudent[];
          const rawSubjects = (Array.isArray(subjectsData) ? subjectsData : []) as DBSubject[];
          const rawGrades = (Array.isArray(gradesData) ? gradesData : []) as { student_id: string; subject: string; midterm_score: number | null; final_score: number | null; term?: string }[];
          const scoredSubjects = rawSubjects
            .map(subject => normalizeScoredExportSubject(subject, setting))
            .filter((subject): subject is DBSubject => subject !== null);

          // Filter classrooms by students, score-enabled subject assignment,
          // and an actual saved score in that subject.
          const eligibleClassrooms = rawClassrooms.filter((c) => {
            const classStudents = rawStudents.filter((s) => s.classroom_id === c.id);
            if (classStudents.length === 0) return false;
            const classStudentIds = new Set(classStudents.map((s) => s.student_id));
            return scoredSubjects.some((subject) => {
              if (!subject.classroom_ids?.includes(c.id)) return false;
              const subjectName = subject.name?.trim().toLowerCase();
              return rawGrades.some((grade) => {
                if (!classStudentIds.has(grade.student_id)) return false;
                const gradeSubject = grade.subject?.trim().toLowerCase();
                return gradeSubject === subjectName &&
                  (grade.midterm_score !== null || grade.final_score !== null);
              });
            });
          });

          setExportClassrooms(eligibleClassrooms);
          setExportStudents(rawStudents);
          setExportSubjects(scoredSubjects);
          setExportGrades(rawGrades);
          setExportClassroomId(prev => (eligibleClassrooms.some(c => c.id === prev) ? prev : (eligibleClassrooms[0]?.id || "")));
        })
        .catch(err => console.error("Failed to load export data", err))
        .finally(() => {
          if (!cancelled) setExportDataLoading(false);
        });
    }

    return () => { cancelled = true; };
  }, [activeTab, exportSettingId, exportType, token, settingsList]);

  // Reset export student when classroom changes
  useEffect(() => {
    setExportStudentId("all");
  }, [exportClassroomId]);

  useEffect(() => {
    if (!exportSettingId || !exportClassroomId) {
      setExportSubjectList([]);
      setExportSelectedSubjectIds([]);
      return;
    }

    const classStudents = exportStudents.filter(s => s.classroom_id === exportClassroomId);
    const classStudentIds = new Set(classStudents.map(s => s.student_id));

    const subjs = exportSubjects.filter(s => {
      const isForClass = s.classroom_ids?.includes(exportClassroomId);
      if (!isForClass) return false;

      if (!includeActivitySubjects && s.subject_type === "activity") return false;

      // ดึงเฉพาะ วิชาเรียน ที่มีการเก็บคะแนนเท่านั้น
      const subName = s.name?.trim().toLowerCase();

      const hasRecordedScore = exportGrades.some(g => {
        if (!classStudentIds.has(g.student_id)) return false;
        const gSub = g.subject?.trim().toLowerCase();
        return gSub === subName && (g.midterm_score !== null || g.final_score !== null);
      });

      return hasRecordedScore;
    });

    setExportSubjectList(subjs);
    setExportSelectedSubjectIds(subjs.map(s => s.id));
  }, [exportSettingId, exportClassroomId, includeActivitySubjects, exportSubjects, exportStudents, exportGrades]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // จัดการผลลัพธ์จากการเชื่อมต่อบัญชี
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linked = params.get("linked");
    const linkError = params.get("linkError");

    if (linked) {
      window.history.replaceState({}, "", "/admin");
      update().then(() => {
        Swal.fire({
          icon: "success",
          title: "สำเร็จ!",
          text: `เชื่อมต่ออีเมลสำเร็จ: ${linked}`,
          timer: 1500
        }).then(() => {
          window.location.reload();
        });
      });
    } else if (linkError) {
      window.history.replaceState({}, "", "/admin");
      Swal.fire("ข้อผิดพลาด", linkError, "error");
    }
  }, [update]);

  useEffect(() => {
    if (loading) return;
    if (!adminUser || !canAccessAdmin || filteredNavItems.length === 0) {
      if (hasHandledAccessFailure.current) return;
      hasHandledAccessFailure.current = true;

      const destination = adminUser?.role === "super_admin"
        ? "/super-admin"
        : adminUser?.role === "teacher"
          ? "/teacher"
          : "/login";

      void Swal.fire({
        icon: "warning",
        title: "ไม่สามารถเข้าใช้งานหน้านี้ได้",
        text: !adminUser
          ? "ไม่พบข้อมูลการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่อีกครั้ง"
          : "สิทธิ์การใช้งานหรือข้อมูล session ไม่พร้อมใช้งาน ระบบจะพาคุณกลับไปยังหน้าที่เหมาะสม",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "var(--primary)",
        allowOutsideClick: false,
      }).then(() => router.replace(destination));
      return;
    }
    if (!token) return;

    let cancelled = false;
    const loadInitialData = async () => {
      setInitialDataLoading(true);
      // The shell only needs the current academic setting. Other data is fetched
      // when its tab is opened, so a slow report cannot block the entire portal.
      await loadSettings(token);
      if (!cancelled) setInitialDataLoading(false);
    };
    void loadInitialData();
    return () => { cancelled = true; };
  }, [loading, adminUser, canAccessAdmin, filteredNavItems.length, token, router]);

  // The login success dialog is created before navigation and is not tied to
  // this page's React tree. Dismiss it when the admin portal is ready.
  useEffect(() => {
    if (!initialDataLoading) Swal.close();
  }, [initialDataLoading]);

  useEffect(() => {
    if (token && selectedSchoolId) {
      // Prevent the previous school's tab data from being requested while the
      // new school's academic settings are still resolving.
      setSelectedSettingId(null);
      setSelectedSubjectSettingId(null);
      setGradeStatusSettingId(null);
      setRankingsSettingId(null);
      setYearlyAvgSettingId(null);
      setScoresSettingId(null);
      setEvalSettingId(null);
      loadSettings(token);
    }
  }, [selectedSchoolId, token]);

  const getSchoolParam = (prefix: "?" | "&" = "&") => {
    return selectedSchoolId ? `${prefix}schoolId=${selectedSchoolId}&school_id=${selectedSchoolId}` : "";
  };

  const loadData = (authToken: string) => {
    const requests: Promise<unknown>[] = [fetch(`/api/users${getSchoolParam("?")}`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.ok ? r.json() : [])
      .then(setUsers)
      .catch(err => console.error("loadData users error:", err))];
    if (selectedSettingId) {
      requests.push(loadStudents(selectedSettingId, authToken));
    }
    if (selectedSubjectSettingId) {
      requests.push(loadSubjects(selectedSubjectSettingId, authToken));
    }
    return Promise.allSettled(requests);
  };

  const loadUsers = (authToken: string) => {
    return fetch(`/api/users${getSchoolParam("?")}`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.ok ? r.json() : [])
      .then(setUsers)
      .catch(err => console.error("loadUsers error:", err));
  };

  const loadEvalTopics = (authToken: string) => {
    return fetch(`/api/evaluations/topics${getSchoolParam("?")}`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.ok ? r.json() : [])
      .then(setEvalTopics)
      .catch(err => console.error("loadEvalTopics error:", err));
  };

  const loadCalendarEvents = (authToken: string) => {
    return fetch(`/api/calendar-events${getSchoolParam("?")}`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.ok ? r.json() : [])
      .then(setCalendarEvents)
      .catch(err => console.error("loadCalendarEvents error:", err));
  };

  // นักเรียนต้องโหลดตามเทอม (selectedSettingId) เพราะห้องเรียน/การลงทะเบียนของนักเรียนแยกกันตามเทอม
  const loadStudents = (settingId: number, authToken: string) => {
    const requestId = ++studentsRequestRef.current;
    return fetch(`/api/students?settingId=${settingId}${getSchoolParam("&")}`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (requestId === studentsRequestRef.current) setStudents(data);
      })
      .catch(err => console.error("loadStudents error:", err));
  };

  const loadSubjects = async (settingId: number, authToken: string) => {
    try {
      const res = await fetch(`/api/subjects?settingId=${settingId}${getSchoolParam("&")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setSubjectsList(await res.json());
    } catch (err) {
      console.error("loadSubjects error:", err);
    }
  };

  const loadSubjectClassrooms = async (settingId: number, authToken: string) => {
    const requestId = ++subjectClassroomsRequestRef.current;
    try {
      const res = await fetch(`/api/classrooms?settingId=${settingId}${getSchoolParam("&")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (requestId === subjectClassroomsRequestRef.current) setSubjectClassrooms(data);
      }
    } catch (err) {
      console.error("loadSubjectClassrooms error:", err);
    }
  };

  const loadSchedulePeriods = async (settingId: number, authToken: string) => {
    try {
      const res = await fetch(`/api/schedule-periods?settingId=${settingId}${getSchoolParam("&")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setSchedulePeriods(await res.json());
    } catch (err) {
      console.error("loadSchedulePeriods error:", err);
    }
  };

  const loadScheduleEntries = async (settingId: number, authToken: string) => {
    try {
      const res = await fetch(`/api/schedules?settingId=${settingId}${getSchoolParam("&")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setScheduleEntries(await res.json());
    } catch (err) {
      console.error("loadScheduleEntries error:", err);
    }
  };

  const loadRankings = async (settingId: number, authToken: string, includeActivityScores = false) => {
    setRankingsLoading(true);
    try {
      const res = await fetch(`/api/grades/rankings?settingId=${settingId}&includeActivityScores=${includeActivityScores}${getSchoolParam("&")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setRankingsData(await res.json());
    } catch (err) {
      console.error("loadRankings error:", err);
    } finally {
      setRankingsLoading(false);
    }
  };

  const handleSelectRankingsSetting = (settingId: number) => {
    setRankingsSettingId(settingId);
    setRankingsClassroomFilter("all");
  };

  const loadStudentScores = async (settingId: number, authToken: string) => {
    const requestId = ++scoresRequestRef.current;
    setScoresLoading(true);
    try {
      const setting = settingsList.find(s => s.id === settingId);
      const termKey = setting ? `${setting.term}/${setting.academic_year}` : "";
      const schoolParam = getSchoolParam("&");
      const [studentsRes, subjectsRes, classroomsRes, gradesRes] = await Promise.all([
        fetch(`/api/students?settingId=${settingId}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`/api/subjects?settingId=${settingId}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`/api/classrooms?settingId=${settingId}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } }),
        termKey
          ? fetch(`/api/grades?term=${encodeURIComponent(termKey)}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } })
          : Promise.resolve(null),
      ]);
      const students = studentsRes.ok ? await studentsRes.json() : [];
      const subjects = subjectsRes.ok ? await subjectsRes.json() : [];
      const classrooms = classroomsRes.ok ? await classroomsRes.json() : [];
      if (requestId !== scoresRequestRef.current) return;
      const populatedClassroomIds = new Set(students.map((student: DBStudent) => student.classroom_id));
      const scoreSubjects = subjects.filter((subject: DBSubject) =>
        (Number(subject.midterm_max_score) || 0) + (Number(subject.final_max_score) || 0) > 0
      );
      const availableClassroomIds = new Set(
        scoreSubjects.flatMap((subject: DBSubject) => subject.classroom_ids || [])
      );

      setScoresStudents(students);
      setScoresSubjects(subjects);
      setScoresClassrooms(classrooms.filter((classroom: { id: string }) =>
        populatedClassroomIds.has(classroom.id) && availableClassroomIds.has(classroom.id)
      ));
      setScoresGrades(gradesRes && gradesRes.ok ? await gradesRes.json() : []);
    } catch (err) {
      console.error("loadStudentScores error:", err);
    } finally {
      if (requestId === scoresRequestRef.current) setScoresLoading(false);
    }
  };

  const handleSelectScoresSetting = (settingId: number) => {
    setScoresSettingId(settingId);
    setScoresClassroomId("");
    setScoresSelectedStudentId("");
  };

  const loadEvalData = async (settingId: number, authToken: string) => {
    const requestId = ++evaluationsRequestRef.current;
    setEvalLoading(true);
    try {
      const schoolParam = getSchoolParam();
      const [studentsRes, classroomsRes, summaryRes] = await Promise.all([
        fetch(`/api/students?settingId=${settingId}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`/api/classrooms?settingId=${settingId}${schoolParam}`, { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`/api/evaluations/summary?settingId=${settingId}`, { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      const [nextStudents, nextClassrooms, nextSummary] = await Promise.all([
        studentsRes.ok ? studentsRes.json() : [],
        classroomsRes.ok ? classroomsRes.json() : [],
        summaryRes.ok ? summaryRes.json() : [],
      ]);
      if (requestId !== evaluationsRequestRef.current) return;
      setEvalStudents(nextStudents);
      setEvalClassrooms(nextClassrooms);
      setEvalSummary(nextSummary);
    } catch (err) {
      console.error("loadEvalData error:", err);
    } finally {
      if (requestId === evaluationsRequestRef.current) setEvalLoading(false);
    }
  };

  const handleSelectEvalSetting = (settingId: number) => {
    setEvalSettingId(settingId);
    setEvalClassroomId("");
  };

  useEffect(() => {
    if (activeTab !== "evaluations" || settingsList.length === 0) return;
    const selected = settingsList.find(setting => setting.id === evalSettingId);
    if (String(selected?.term) === "2") return;
    const current = selected || settingsList.find(setting => setting.is_active) || settingsList[0];
    const termTwo = settingsList.find(setting =>
      String(setting.academic_year) === String(current?.academic_year) && String(setting.term) === "2"
    ) || settingsList.find(setting => String(setting.term) === "2");
    if (termTwo) handleSelectEvalSetting(termTwo.id);
  }, [activeTab, evalSettingId, settingsList]);

  const handleAddEvalTopic = async () => {
    if (!token || !evalTopicForm.name_th.trim()) return;
    setEvalSavingTopic(true);
    try {
      const res = await fetch("/api/evaluations/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(evalTopicForm),
      });
      if (res.ok) {
        setEvalTopicForm({ name_th: "", name_rumi: "", name_jawi: "" });
        loadEvalTopics(token);
      } else {
        const data = await res.json();
        Swal.fire("ข้อผิดพลาด", data.error || "ไม่สามารถเพิ่มหัวข้อได้", "error");
      }
    } finally {
      setEvalSavingTopic(false);
    }
  };

  const handleImportEvalTopics = async (topics: { name_th: string; name_rumi?: string; name_jawi?: string }[]) => {
    if (!token) return;
    if (topics.length === 0) {
      Swal.fire("ไม่พบหัวข้อ", "กรุณาตรวจสอบว่ามีคอลัมน์ชื่อหัวข้อ (ไทย) * และมีข้อมูลอย่างน้อย 1 แถว", "warning");
      return;
    }
    setEvalSavingTopic(true);
    try {
      const res = await fetch("/api/evaluations/topics/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topics }),
      });
      const data = await res.json();
      if (!res.ok) {
        Swal.fire("นำเข้าไม่สำเร็จ", data.error || "ไม่สามารถนำเข้าหัวข้อได้", "error");
        return;
      }
      await loadEvalTopics(token);
      Swal.fire({
        title: "นำเข้าสำเร็จ",
        text: `เพิ่ม ${data.created} หัวข้อ${data.skipped ? ` · ข้าม ${data.skipped} หัวข้อที่ซ้ำ` : ""}`,
        icon: "success",
      });
    } finally {
      setEvalSavingTopic(false);
    }
  };

  const handleUpdateEvalTopic = async (id: string, patch: Partial<{ name_th: string; name_rumi: string; name_jawi: string; sort_order: number; is_active: boolean }>) => {
    if (!token) return;
    const res = await fetch(`/api/evaluations/topics/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    if (res.ok) loadEvalTopics(token);
  };

  const handleReorderEvalTopic = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= evalTopics.length) return;
    const a = evalTopics[index];
    const b = evalTopics[targetIndex];
    handleUpdateEvalTopic(a.id, { sort_order: b.sort_order });
    handleUpdateEvalTopic(b.id, { sort_order: a.sort_order });
  };

  const handleDeleteEvalTopic = async (id: string) => {
    if (!token) return;
    const confirm = await Swal.fire({
      title: "ลบหัวข้อนี้?",
      text: "ลบได้เฉพาะหัวข้อที่ยังไม่มีการประเมินบันทึกไว้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/evaluations/topics/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      loadEvalTopics(token);
    } else {
      const data = await res.json();
      Swal.fire("ลบไม่ได้", data.error || "มีการประเมินที่ใช้หัวข้อนี้อยู่ กรุณาปิดใช้งานแทน", "error");
    }
  };

  const loadYearlyAverage = async (settingId: number, authToken: string) => {
    setYearlyAvgLoading(true);
    try {
      const checkRes = await fetch(`/api/grades/rankings/check-combined?settingId=${settingId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const checkData = await checkRes.json();
      const available = checkData.combined_available === true;
      setYearlyAvgAvailable(available);
      setYearlyAvgReason(checkData.reason || "");
      if (available) {
        const res = await fetch(`/api/grades/rankings?settingId=${settingId}&mode=combined&includeDetails=1`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const payload = await res.json();
          if (Array.isArray(payload)) {
            setYearlyAvgData(payload);
            setYearlyAvgSubjects([]);
            setYearlyAvgGrades([]);
          } else {
            setYearlyAvgData(Array.isArray(payload?.rankings) ? payload.rankings : []);
            setYearlyAvgSubjects(Array.isArray(payload?.subjects) ? payload.subjects : []);
            setYearlyAvgGrades(Array.isArray(payload?.grades) ? payload.grades : []);
          }
        } else {
          setYearlyAvgData([]);
          setYearlyAvgSubjects([]);
          setYearlyAvgGrades([]);
        }
      } else {
        setYearlyAvgData([]);
        setYearlyAvgSubjects([]);
        setYearlyAvgGrades([]);
      }
    } finally {
      setYearlyAvgLoading(false);
    }
  };

  const handleSelectYearlyAvgSetting = (settingId: number) => {
    setYearlyAvgSettingId(settingId);
    setYearlyAvgClassroomFilter("all");
  };

  const loadGradeStatus = async (settingId: number, authToken: string) => {
    setGradeStatusLoading(true);
    setSelectedGradeStatusSubject("");
    try {
      const res = await fetch(`/api/grades/status?settingId=${settingId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setGradeStatusData(await res.json());
    } finally {
      setGradeStatusLoading(false);
    }
  };

  const openStudentDetail = async (row: GradeStatusRow) => {
    if (!row.classroom_id || !gradeStatusSettingId || !token) return;
    const setting = settingsList.find((s: any) => s.id === gradeStatusSettingId);
    if (!setting) return;
    const termKey = `${setting.term}/${setting.academic_year}`;
    setStudentDetailModal({
      open: true, subjectName: row.subject_name, classroomName: row.classroom_name || "",
      teacherName: row.teacher_name || "ไม่ระบุ",
      midtermMax: Number(row.midterm_max_score) || 50, finalMax: Number(row.final_max_score) || 50,
      students: [], loading: true,
    });
    try {
      const res = await fetch(`/api/grades/status/students?subjectName=${encodeURIComponent(row.subject_name)}&classroomId=${row.classroom_id}&term=${encodeURIComponent(termKey)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStudentDetailModal(prev => ({ ...prev, students: data, loading: false }));
      } else {
        setStudentDetailModal(prev => ({ ...prev, loading: false }));
      }
    } catch (err) {
      console.error("openStudentDetail error:", err);
      setStudentDetailModal(prev => ({ ...prev, loading: false }));
    }
  };

  const handleSelectGradeStatusSetting = (settingId: number) => {
    setGradeStatusSettingId(settingId);
  };

  const handleSelectSubjectSetting = (settingId: number) => {
    setSelectedSubjectSettingId(settingId);
    setScheduleClassroomId("");
  };

  const loadClassrooms = async (settingId: number, authToken: string) => {
    const requestId = ++classroomsRequestRef.current;
    try {
      const schoolParam = selectedSchoolId ? `&school_id=${selectedSchoolId}` : "";
      const res = await fetch(`/api/classrooms?settingId=${settingId}${schoolParam}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (requestId === classroomsRequestRef.current) setClassrooms(data);
      }
    } catch (err) {
      console.error("loadClassrooms error:", err);
    }
  };

  const loadSettings = async (authToken: string) => {
    try {
      const res = await fetch(`/api/settings${getSchoolParam("?")}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const list = await res.json();
      setSettingsList(list);

      const activeSetting = list.find((s: any) => s.is_active);
      if (activeSetting) {
        setAdminYear(activeSetting.academic_year ?? "2568");
        setAdminTerm(activeSetting.term ?? "1");
        setStartDate(activeSetting.start_date ?? "");
        setEndDate(activeSetting.end_date ?? "");
        const todayStr = new Date().toISOString().split("T")[0];
        setIsGradingActive(todayStr >= (activeSetting.start_date ?? "") && todayStr <= (activeSetting.end_date ?? ""));
        // Keep the active setting ready for the navigation and defer each tab's
        // data request until that tab is actually opened.
        setSelectedSettingId(activeSetting.id);
        setSelectedSubjectSettingId(activeSetting.id);
        setGradeStatusSettingId(activeSetting.id);
        setRankingsSettingId(activeSetting.id);
        setYearlyAvgSettingId(activeSetting.id);
        setScoresSettingId(activeSetting.id);
        setEvalSettingId(activeSetting.id);
      } else {
        setIsGradingActive(false);
      }
    } catch (err) {
      console.error("loadSettings error:", err);
    }
  };

  useEffect(() => {
    if (initialDataLoading || !token) return;
    // Settings are intentionally loaded before this effect. A tab's data is
    // loaded only after the admin chooses that tab instead of all at login.
    const defaultSettingId = selectedSettingId;
    if (defaultSettingId === null) return;

    let cancelled = false;
    const loadActiveTab = async () => {
      setActiveTabLoading(true);
      try {
        switch (activeTab) {
          case "dashboard":
            await Promise.all([
              loadData(token),
              loadClassrooms(defaultSettingId, token),
              loadSchedulePeriods(selectedSubjectSettingId ?? defaultSettingId, token),
            ]);
            break;
          case "users":
            await Promise.all([
              loadUsers(token),
              loadClassrooms(defaultSettingId, token),
              loadStudents(defaultSettingId, token),
            ]);
            break;
          case "classrooms":
            await loadClassrooms(defaultSettingId, token);
            break;
          case "students":
            await Promise.all([loadClassrooms(defaultSettingId, token), loadStudents(defaultSettingId, token)]);
            break;
          case "subjects":
            await Promise.all([
              loadSubjects(selectedSubjectSettingId ?? defaultSettingId, token),
              loadSubjectClassrooms(selectedSubjectSettingId ?? defaultSettingId, token),
            ]);
            break;
          case "schedule": {
            const settingId = selectedSubjectSettingId ?? defaultSettingId;
            await Promise.all([
              loadUsers(token),
              loadSubjects(settingId, token),
              loadSubjectClassrooms(settingId, token),
              loadSchedulePeriods(settingId, token),
              loadScheduleEntries(settingId, token),
            ]);
            break;
          }
          case "grade-status":
            await loadGradeStatus(gradeStatusSettingId ?? defaultSettingId, token);
            break;
          case "student-scores":
            await loadStudentScores(scoresSettingId ?? defaultSettingId, token);
            break;
          case "rankings":
            await loadRankings(rankingsSettingId ?? defaultSettingId, token, rankingsIncludeActivityScores);
            break;
          case "yearly-average":
            await loadYearlyAverage(yearlyAvgSettingId ?? defaultSettingId, token);
            break;
          case "evaluations":
            await Promise.all([loadEvalTopics(token), loadEvalData(evalSettingId ?? defaultSettingId, token)]);
            break;
          case "calendar":
            await loadCalendarEvents(token);
            break;
          case "settings":
            await loadClassrooms(defaultSettingId, token);
            break;
        }
      } finally {
        if (!cancelled) setActiveTabLoading(false);
      }
    };

    void loadActiveTab();
    return () => { cancelled = true; };
  }, [
    activeTab,
    evalSettingId,
    gradeStatusSettingId,
    initialDataLoading,
    rankingsIncludeActivityScores,
    rankingsSettingId,
    scoresSettingId,
    selectedSettingId,
    selectedSubjectSettingId,
    token,
    yearlyAvgSettingId,
  ]);

  const handleAddSetting = async () => {
    const { value: formValues } = await Swal.fire({
      title: "เพิ่มปีการศึกษา/เทอม ใหม่",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-year" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ปีการศึกษา <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-year" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น 2569">
          </div>
          <div>
            <label for="swal-term" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">เทอม <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-term" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น 1 หรือ 2">
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-muted/40 cursor-pointer">
            <input id="swal-is-final-term" type="checkbox" class="w-4 h-4 mt-0.5 text-emerald-600 rounded border-border cursor-pointer">
            <div>
              <div class="text-xs font-bold text-foreground">เป็นเทอมสุดท้ายของปีการศึกษา</div>
              <div class="text-xs text-muted-foreground mt-0.5">ใช้เปิดใช้งานการอนุมัติจบการศึกษา (เช่น เทอม 2 หรือ เทอม 3 สำหรับ รร. ที่มี 3 เทอม)</div>
            </div>
          </label>
          <div>
            <label for="swal-start-date" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">วันเริ่มต้นภาคเรียน <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-start-date" type="date" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
          </div>
          <div>
            <label for="swal-end-date" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">วันสิ้นสุดภาคเรียน <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-end-date" type="date" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
          </div>
          <div>
            <label for="swal-academic-head" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">หัวหน้าฝ่ายวิชาการ / Ketua Bahagian Pelajaran</label>
            <input id="swal-academic-head" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="ระบุชื่อหัวหน้าฝ่ายวิชาการ">
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="swal-midterm-max" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">คะแนนเก็บเต็ม <span class="text-red-500 dark:text-red-400">*</span></label>
              <input id="swal-midterm-max" type="number" min="1" value="50" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
            </div>
            <div>
              <label for="swal-final-max" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">คะแนนสอบเต็ม <span class="text-red-500 dark:text-red-400">*</span></label>
              <input id="swal-final-max" type="number" min="1" value="50" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
            </div>
          </div>
          <div class="mt-2">
            <div id="page-group-1" class="block text-xs font-bold text-muted-foreground mb-2 uppercase tracking-wider">วันที่มีการเรียนการสอน</div>
            <div role="group" aria-labelledby="page-group-1" class="grid grid-cols-3 gap-2">
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="1" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" checked> จันทร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="2" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" checked> อังคาร</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="3" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" checked> พุธ</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="4" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" checked> พฤหัสบดี</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="5" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" checked> ศุกร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="6" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border"> เสาร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="0" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border"> อาทิตย์</label>
            </div>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      didOpen: () => {
        const termInput = document.getElementById("swal-term") as HTMLInputElement | null;
        const finalCheckbox = document.getElementById("swal-is-final-term") as HTMLInputElement | null;
        if (!termInput || !finalCheckbox) return;
        let userToggled = false;
        finalCheckbox.addEventListener("change", () => {
          userToggled = true;
        });
        termInput.addEventListener("input", () => {
          if (!userToggled) {
            finalCheckbox.checked = termInput.value.trim() === "2";
          }
        });
      },
      preConfirm: () => {
        const year = (document.getElementById("swal-year") as HTMLInputElement).value;
        const term = (document.getElementById("swal-term") as HTMLInputElement).value;
        const isFinalTerm = (document.getElementById("swal-is-final-term") as HTMLInputElement).checked;
        const startDate = (document.getElementById("swal-start-date") as HTMLInputElement).value;
        const endDate = (document.getElementById("swal-end-date") as HTMLInputElement).value;
        const academicHead = (document.getElementById("swal-academic-head") as HTMLInputElement).value;
        const midtermMax = (document.getElementById("swal-midterm-max") as HTMLInputElement).value;
        const finalMax = (document.getElementById("swal-final-max") as HTMLInputElement).value;
        const scheduleDays = Array.from(document.querySelectorAll('.swal-day-checkbox:checked')).map(cb => Number((cb as HTMLInputElement).value));

        if (!year || !term || !startDate || !endDate || !midtermMax || !finalMax) {
          Swal.showValidationMessage("กรุณากรอกข้อมูลให้ครบถ้วน");
          return null;
        }

        if (scheduleDays.length === 0) {
          Swal.showValidationMessage("กรุณาเลือกวันที่มีการเรียนการสอนอย่างน้อย 1 วัน");
          return null;
        }

        if (startDate > endDate) {
          Swal.showValidationMessage("วันเริ่มต้นต้องไม่เกินวันสิ้นสุดภาคเรียน");
          return null;
        }

        return { year, term, isFinalTerm, startDate, endDate, academicHead, midtermMax, finalMax, scheduleDays };
      }
    });

    if (formValues) {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          academic_year: formValues.year.trim(),
          term: formValues.term.trim(),
          is_final_term: formValues.isFinalTerm,
          start_date: formValues.startDate,
          end_date: formValues.endDate,
          academic_head: formValues.academicHead.trim() || null,
          midterm_max_score: Number(formValues.midtermMax),
          final_max_score: Number(formValues.finalMax),
          schedule_days: formValues.scheduleDays,
          is_grade_released: false,
        }),
      });

      if (!res.ok) {
        Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
        return;
      }

      if (token) loadSettings(token);
      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "เพิ่มปีการศึกษาใหม่เรียบร้อยแล้ว",
        confirmButtonColor: "var(--primary)"
      });
    }
  };

  const handleEditSetting = async (setting: any) => {
    const activeDays = Array.isArray(setting.schedule_days) ? setting.schedule_days : [1, 2, 3, 4, 5];
    const isChecked = (day: number) => activeDays.includes(day) ? "checked" : "";

    const { value: formValues } = await Swal.fire({
      title: "แก้ไขปีการศึกษา/เทอม",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-year" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ปีการศึกษา <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-year" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${setting.academic_year}">
          </div>
          <div>
            <label for="swal-term" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">เทอม <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-term" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${setting.term}">
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-muted/40 cursor-pointer">
            <input id="swal-is-final-term" type="checkbox" class="w-4 h-4 mt-0.5 text-emerald-600 rounded border-border cursor-pointer" ${setting.is_final_term ? "checked" : ""}>
            <div>
              <div class="text-xs font-bold text-foreground">เป็นเทอมสุดท้ายของปีการศึกษา</div>
              <div class="text-xs text-muted-foreground mt-0.5">ใช้เปิดใช้งานการอนุมัติจบการศึกษา (เช่น เทอม 2 หรือ เทอม 3 สำหรับ รร. ที่มี 3 เทอม)</div>
            </div>
          </label>
          <div>
            <label for="swal-start-date" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">วันเริ่มต้นภาคเรียน <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-start-date" type="date" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${setting.start_date || ''}">
          </div>
          <div>
            <label for="swal-end-date" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">วันสิ้นสุดภาคเรียน <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-end-date" type="date" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${setting.end_date || ''}">
          </div>
          <div>
            <label for="swal-academic-head" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">หัวหน้าฝ่ายวิชาการ / Ketua Bahagian Pelajaran</label>
            <input id="swal-academic-head" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${setting.academic_head || ''}" placeholder="ระบุชื่อหัวหน้าฝ่ายวิชาการ">
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="swal-midterm-max" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">คะแนนเก็บเต็ม <span class="text-red-500 dark:text-red-400">*</span></label>
              <input id="swal-midterm-max" type="number" min="1" value="${setting.midterm_max_score ?? 50}" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
            </div>
            <div>
              <label for="swal-final-max" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">คะแนนสอบเต็ม <span class="text-red-500 dark:text-red-400">*</span></label>
              <input id="swal-final-max" type="number" min="1" value="${setting.final_max_score ?? 50}" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm">
            </div>
          </div>
          <div class="mt-2">
            <div id="page-group-2" class="block text-xs font-bold text-muted-foreground mb-2 uppercase tracking-wider">วันที่มีการเรียนการสอน</div>
            <div role="group" aria-labelledby="page-group-2" class="grid grid-cols-3 gap-2">
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="1" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(1)}> จันทร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="2" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(2)}> อังคาร</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="3" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(3)}> พุธ</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="4" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(4)}> พฤหัสบดี</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="5" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(5)}> ศุกร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="6" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(6)}> เสาร์</label>
              <label class="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" value="0" class="swal-day-checkbox w-4 h-4 text-indigo-600 dark:text-indigo-400 rounded border-border" ${isChecked(0)}> อาทิตย์</label>
            </div>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      preConfirm: () => {
        const year = (document.getElementById("swal-year") as HTMLInputElement).value;
        const term = (document.getElementById("swal-term") as HTMLInputElement).value;
        const isFinalTerm = (document.getElementById("swal-is-final-term") as HTMLInputElement).checked;
        const startDate = (document.getElementById("swal-start-date") as HTMLInputElement).value;
        const endDate = (document.getElementById("swal-end-date") as HTMLInputElement).value;
        const academicHead = (document.getElementById("swal-academic-head") as HTMLInputElement).value;
        const midtermMax = (document.getElementById("swal-midterm-max") as HTMLInputElement).value;
        const finalMax = (document.getElementById("swal-final-max") as HTMLInputElement).value;
        const scheduleDays = Array.from(document.querySelectorAll('.swal-day-checkbox:checked')).map(cb => Number((cb as HTMLInputElement).value));

        if (!year || !term || !startDate || !endDate || !midtermMax || !finalMax) {
          Swal.showValidationMessage("กรุณากรอกข้อมูลให้ครบถ้วน");
          return null;
        }

        if (scheduleDays.length === 0) {
          Swal.showValidationMessage("กรุณาเลือกวันที่มีการเรียนการสอนอย่างน้อย 1 วัน");
          return null;
        }

        if (startDate > endDate) {
          Swal.showValidationMessage("วันเริ่มต้นต้องไม่เกินวันสิ้นสุดภาคเรียน");
          return null;
        }

        return { year, term, isFinalTerm, startDate, endDate, academicHead, midtermMax, finalMax, scheduleDays };
      }
    });

    if (formValues) {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: setting.id,
          academic_year: formValues.year.trim(),
          term: formValues.term.trim(),
          is_final_term: formValues.isFinalTerm,
          start_date: formValues.startDate,
          end_date: formValues.endDate,
          academic_head: formValues.academicHead.trim() || null,
          midterm_max_score: Number(formValues.midtermMax),
          final_max_score: Number(formValues.finalMax),
          schedule_days: formValues.scheduleDays,
          is_grade_released: setting.is_grade_released,
          grade_release_date: setting.grade_release_date,
          is_ranking_released: setting.is_ranking_released,
        }),
      });

      if (!res.ok) {
        Swal.fire("ข้อผิดพลาด", "บันทึกไม่สำเร็จ กรุณาลองใหม่", "error");
        return;
      }

      if (token) loadSettings(token);
      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "แก้ไขปีการศึกษาเรียบร้อยแล้ว",
        confirmButtonColor: "var(--primary)"
      });
    }
  };

  const handleDeleteSetting = async (id: string, name: string) => {
    const res = await Swal.fire({
      title: `ยืนยันการลบ ${name}?`,
      text: "การลบปีการศึกษานี้จะไม่สามารถกู้คืนได้ และไม่สามารถลบปีการศึกษาปัจจุบันที่เปิดใช้งานอยู่ได้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (res.isConfirmed) {
      const deleteRes = await fetch(`/api/settings?id=${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!deleteRes.ok) {
        const errorData = await deleteRes.json();
        Swal.fire("ข้อผิดพลาด", errorData.error || "ลบไม่สำเร็จ กรุณาลองใหม่", "error");
        return;
      }

      if (token) loadSettings(token);
      Swal.fire("ลบสำเร็จ", `ลบปีการศึกษา ${name} เรียบร้อยแล้ว`, "success");
    }
  };
  const handleOpenAssignModal = (classroom: { id: string; name: string }) => {
    setTargetClassroom(classroom);
    setSelectedStudentsForAssign([]);
    setSearchAssignStudent("");
    setIsAssignModalOpen(true);
  };

  const handleSaveAssignedStudents = async () => {
    if (!targetClassroom || selectedStudentsForAssign.length === 0) return;
    const res = await fetch(`/api/classrooms/${targetClassroom.id}/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ student_ids: selectedStudentsForAssign })
    });
    if (res.ok) {
      Swal.fire("สำเร็จ", "เพิ่มนักเรียนเข้าชั้นเรียนแล้ว", "success");
      if (token) loadData(token);
      setIsAssignModalOpen(false);
    } else {
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถเพิ่มนักเรียนได้", "error");
    }
  };

  const handleRemoveStudentFromClass = async (student: DBStudent) => {
    const res = await Swal.fire({
      title: `นำ ${student.name} ออกจากชั้นเรียน?`,
      text: "นักเรียนคนนี้จะกลายเป็น 'ยังไม่มีห้องเรียน'",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "นำออก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--warning)"
    });
    if (res.isConfirmed) {
      const updateRes = await fetch(`/api/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ student_id: student.student_id, name: student.name, classroom_id: null, setting_id: selectedSettingId }),
      });
      if (updateRes.ok) {
        Swal.fire("สำเร็จ", "นำนักเรียนออกจากชั้นเรียนเรียบร้อยแล้ว", "success");
        if (token) loadData(token);
      } else {
        Swal.fire("ข้อผิดพลาด", "ไม่สามารถนำนักเรียนออกได้", "error");
      }
    }
  };

  const handleOpenCopyModal = () => {
    setCopySourceSettingId(null);
    setCopyTargetSettingId(null);
    setSourceClassrooms([]);
    setCopyClassroomsMap({});
    setIsCopyModalOpen(true);
  };

  useEffect(() => {
    if (isCopyModalOpen && copySourceSettingId) {
      fetch(`/api/classrooms?settingId=${copySourceSettingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          setSourceClassrooms(data);
          const sourceSetting = settingsList.find(s => String(s.id) === String(copySourceSettingId));
          const isSourceFinalTerm = sourceSetting?.is_final_term === true;
          const initialMap: Record<string, { selected: boolean; newName: string; nameThai: string; nameRumi: string; nameJawi: string; moveStudents: boolean }> = {};
          data.forEach((c: any) => {
            initialMap[c.id] = {
              selected: true,
              newName: c.name,
              nameThai: c.name_thai || "",
              nameRumi: c.name_rumi || "",
              nameJawi: c.name_jawi || "",
              moveStudents: !(isSourceFinalTerm && c.is_graduating),
            };
          });
          setCopyClassroomsMap(initialMap);
        })
        .catch(err => console.error("Failed to load source classrooms", err));
    } else {
      setSourceClassrooms([]);
      setCopyClassroomsMap({});
    }
  }, [isCopyModalOpen, copySourceSettingId, token]);

  const handleSaveCopyClassrooms = async () => {
    if (!copyTargetSettingId) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกเทอมปลายทาง", "warning");
      return;
    }
    const payloadClassrooms = sourceClassrooms
      .filter(c => copyClassroomsMap[c.id]?.selected)
      .map(c => ({
        old_classroom_id: c.id,
        new_name: copyClassroomsMap[c.id].newName,
        name_thai: copyClassroomsMap[c.id].nameThai || null,
        name_rumi: copyClassroomsMap[c.id].nameRumi || null,
        name_jawi: copyClassroomsMap[c.id].nameJawi || null,
        move_students: copyClassroomsMap[c.id].moveStudents,
        is_graduating: Boolean((c as any).is_graduating),
      }));

    if (payloadClassrooms.length === 0) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกอย่างน้อย 1 ชั้นเรียนที่ต้องการคัดลอก", "warning");
      return;
    }

    const res = await fetch("/api/classrooms/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        target_setting_id: copyTargetSettingId,
        classrooms: payloadClassrooms
      })
    });

    if (res.ok) {
      Swal.fire("สำเร็จ", "คัดลอกชั้นเรียนและย้ายนักเรียนเรียบร้อยแล้ว", "success");
      setIsCopyModalOpen(false);
      if (token) {
        if (copyTargetSettingId === selectedSettingId) {
          loadClassrooms(selectedSettingId, token);
        }
        loadData(token);
      }
    } else {
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถคัดลอกชั้นเรียนได้", "error");
    }
  };



  const handleOpenCopySubjectsModal = () => {
    setCopySubjectsSourceId(null);
    setCopySubjectsTargetId(null);
    setSourceSubjects([]);
    setCopySubjectsSelected({});
    setIsCopySubjectsModalOpen(true);
  };

  useEffect(() => {
    if (isCopySubjectsModalOpen && copySubjectsSourceId) {
      fetch(`/api/subjects?settingId=${copySubjectsSourceId}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then((data: DBSubject[]) => {
          setSourceSubjects(data);
          const sel: Record<string, boolean> = {};
          data.forEach(s => { sel[s.id] = true; });
          setCopySubjectsSelected(sel);
        })
        .catch(err => console.error("Failed to load source subjects", err));
    } else {
      setSourceSubjects([]);
      setCopySubjectsSelected({});
    }
  }, [isCopySubjectsModalOpen, copySubjectsSourceId, token]);

  const handleSaveCopySubjects = async () => {
    if (!copySubjectsTargetId) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกเทอมปลายทาง", "warning");
      return;
    }
    const selected = sourceSubjects.filter(s => copySubjectsSelected[s.id]);
    if (selected.length === 0) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกวิชาอย่างน้อย 1 วิชา", "warning");
      return;
    }
    const res = await fetch("/api/subjects/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        source_setting_id: copySubjectsSourceId,
        target_setting_id: copySubjectsTargetId,
        subject_ids: selected.map(s => s.id)
      })
    });
    if (res.ok) {
      const data = await res.json();
      const skippedText = data.skipped ? ` (ข้าม ${data.skipped} วิชาที่มีชื่อซ้ำในเทอมปลายทาง)` : "";
      Swal.fire("สำเร็จ", `คัดลอกวิชาเรียน ${data.created} วิชาเรียบร้อยแล้ว${skippedText}`, "success");
      setIsCopySubjectsModalOpen(false);
      if (token && copySubjectsTargetId?.toString() === selectedSubjectSettingId?.toString()) {
        const refreshed = await fetch(`/api/subjects?settingId=${selectedSubjectSettingId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (refreshed.ok) setSubjectsList(await refreshed.json());
      }
    } else {
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถคัดลอกวิชาเรียนได้", "error");
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    router.push("/login");
  };

  const handleConnectGoogle = async () => {
    if (adminUser?.email) {
      const result = await Swal.fire({
        title: "การเชื่อมต่อบัญชีโซเชียล",
        text: `คุณเชื่อมต่อบัญชีด้วยอีเมล ${adminUser.email} อยู่ในขณะนี้`,
        icon: "info",
        showCancelButton: true,
        confirmButtonText: "ยกเลิกการเชื่อมต่อ",
        cancelButtonText: "ปิด",
        confirmButtonColor: "var(--destructive)",
        cancelButtonColor: "var(--muted-foreground)"
      });

      if (result.isConfirmed) {
        Swal.fire({
          title: "กำลังดำเนินการ...",
          allowOutsideClick: false,
          didOpen: () => { Swal.showLoading(); }
        });

        try {
          const res = await fetch("/api/auth/unlink-account", { method: "POST" });
          if (res.ok) {
            await update();
            Swal.fire({
              icon: "success",
              title: "สำเร็จ",
              text: "ยกเลิกการเชื่อมต่อบัญชีโซเชียลเรียบร้อยแล้ว",
              timer: 1500
            }).then(() => {
              window.location.reload();
            });
          } else {
            throw new Error("ไม่สามารถยกเลิกการเชื่อมต่อได้");
          }
        } catch (err: any) {
          Swal.fire("ข้อผิดพลาด", err.message || "เกิดข้อผิดพลาดในการยกเลิกการเชื่อมต่อ", "error");
        }
      }
    } else {
      Swal.fire({
        title: "เชื่อมต่อบัญชีโซเชียล",
        text: "เลือกบริการที่คุณต้องการใช้เชื่อมต่อกับบัญชีของคุณ",
        icon: "question",
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: "ยกเลิก",
        cancelButtonColor: "var(--muted-foreground)",
        html: `
          <div class="flex flex-col gap-3 mt-4 text-foreground text-left">
            <button id="link-google-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-indigo-500 hover:bg-indigo-50/5 dark:hover:bg-indigo-500/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ Google</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-line-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-emerald-500 hover:bg-emerald-50/5 dark:hover:bg-emerald-500/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#06C755">
                  <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ LINE</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button id="link-facebook-btn" class="flex items-center justify-between w-full px-5 py-4 rounded-xl border border-border hover:border-blue-600 hover:bg-blue-50/5 dark:hover:bg-blue-600/10 transition-all font-semibold cursor-pointer group">
              <div class="flex items-center gap-3">
                <svg class="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" fill="#1877F2">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                <span class="text-sm dark:text-white">เชื่อมต่อกับ Facebook</span>
              </div>
              <svg class="w-4 h-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        `,
        didOpen: () => {
          const googleBtn = document.getElementById("link-google-btn");
          const lineBtn = document.getElementById("link-line-btn");
          const facebookBtn = document.getElementById("link-facebook-btn");

          if (googleBtn) {
            googleBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-google/start";
            });
          }
          if (lineBtn) {
            lineBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-line/start";
            });
          }
          if (facebookBtn) {
            facebookBtn.addEventListener("click", () => {
              Swal.close();
              window.location.href = "/api/link-facebook/start";
            });
          }
        }
      });
    }
  };

  const handleChangePassword = async () => {
    const { value: newPassword } = await Swal.fire({
      title: "เปลี่ยนรหัสผ่าน",
      input: "password",
      inputLabel: "รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)",
      inputPlaceholder: "กรอกรหัสผ่านใหม่",
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--primary)",
      inputValidator: (value) => {
        if (!value || value.length < 6) {
          return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร!";
        }
      }
    });

    if (newPassword) {
      const res = await fetch("/api/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newPassword }),
      });

      if (res.ok) {
        Swal.fire("สำเร็จ!", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "success");
      } else {
        const data = await res.json();
        Swal.fire("ข้อผิดพลาด", data.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้", "error");
      }
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (adminUser?.id === id) {
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถลบบัญชีของตัวเองได้", "error");
      return;
    }
    const res = await Swal.fire({
      title: "ยืนยันการลบ?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (res.isConfirmed) {
      await fetch(`/api/users/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (token) loadData(token);
      Swal.fire("ลบสำเร็จ", "", "success");
    }
  };

  const handleBulkDeleteUsers = async () => {
    if (selectedUserIds.length === 0) return;
    if (adminUser && selectedUserIds.includes(adminUser.id)) {
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถลบบัญชีของตัวเองผ่านการลบหลายรายการได้ โปรดเอาตัวเลือกบัญชีของคุณออก", "error");
      return;
    }
    const res = await Swal.fire({
      title: `ยืนยันการลบผู้ใช้งาน ${selectedUserIds.length} รายการ?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบทั้งหมด",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (res.isConfirmed) {
      Swal.fire({
        title: 'กำลังลบข้อมูล...',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
      let successCount = 0;
      for (const id of selectedUserIds) {
        const dRes = await fetch(`/api/users/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
        if (dRes.ok) successCount++;
      }
      if (token) loadData(token);
      setSelectedUserIds([]);
      Swal.fire("ลบสำเร็จ", `ลบข้อมูลผู้ใช้งาน ${successCount} รายการเรียบร้อยแล้ว`, "success");
    }
  };

  // =========================================
  // User Import Handler
  // =========================================
  const handleImportUsers = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = event.target?.result;
        if (!data) return;

        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(worksheet);

        if (rows.length === 0) {
          Swal.fire("ข้อผิดพลาด", "ไม่พบข้อมูลในไฟล์", "error");
          return;
        }

        const normalizedRows = rows.map(row => {
          const newRow: any = {};
          for (const key in row) {
            newRow[key.toLowerCase().trim()] = row[key];
          }
          return newRow;
        });

        const validRows = normalizedRows.filter(row => {
          if (!row.role) return false;
          const roleStr = String(row.role).trim().toLowerCase();
          if (roleStr === 'student' || roleStr === 'teacher') return true;
          return row.username && row.password;
        });
        if (validRows.length === 0) {
          Swal.fire("ข้อผิดพลาด", "รูปแบบข้อมูลไม่ถูกต้อง", "error");
          return;
        }

        Swal.fire({
          title: 'กำลังนำเข้าข้อมูล...',
          html: 'นำเข้า <b>0</b> / ' + validRows.length,
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          }
        });

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < validRows.length; i++) {
          const row = validRows[i];
          const rawPassword =
            row.password !== undefined && row.password !== null
              ? String(row.password).trim()
              : "";
          const body: any = {
            name: row.name ? String(row.name).trim() : undefined,
            username: row.username ? String(row.username).trim() : undefined,
            password: rawPassword || "1234567",
            role: String(row.role).trim().toLowerCase(),
          };

          if (body.role === 'admin') {
            failCount++;
            Swal.update({ html: `นำเข้า <b>${i + 1}</b> / ${validRows.length}` });
            continue;
          }

          if (body.role === 'student') {
            body.student_id = row.student_id ? String(row.student_id).trim() : undefined;
            if (row.gender) {
              const g = String(row.gender).trim().toLowerCase();
              if (g === 'male' || g === 'ชาย') body.gender = 'male';
              else if (g === 'female' || g === 'หญิง') body.gender = 'female';
            }
          }

          const res = await fetch("/api/users", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(body)
          });

          if (res.ok) {
            successCount++;
          } else {
            failCount++;
          }

          Swal.update({
            html: `นำเข้า <b>${i + 1}</b> / ${validRows.length}`
          });
        }

        if (token) loadData(token);

        Swal.fire({
          icon: failCount === 0 ? "success" : "warning",
          title: "นำเข้าเสร็จสิ้น",
          text: `สำเร็จ ${successCount} รายการ, ล้มเหลว ${failCount} รายการ`,
          confirmButtonColor: "var(--primary)"
        });

      } catch (err) {
        console.error(err);
        Swal.fire("ข้อผิดพลาด", "ไม่สามารถอ่านไฟล์ได้", "error");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { name: "สมชาย รักเรียน", username: "", password: "", role: "student", student_id: "" },
      { name: "คุณครู ใจดี", username: "teacher1", password: "password123", role: "teacher", student_id: "" }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "users_template.xlsx");
  };

  const handleDownloadClassroomTemplate = () => {
    const data = students.length > 0 ? students.map(s => ({
      student_id: s.student_id,
      name: s.name,
      classroom_name: ""
    })) : [{ student_id: "", name: "", classroom_name: "" }];

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Classrooms");
    XLSX.writeFile(wb, "classrooms_template.xlsx");
  };

  const handleImportClassrooms = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedSettingId || !token) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet) as any[];

      if (rows.length === 0) {
        Swal.fire("ข้อผิดพลาด", "ไม่พบข้อมูลในไฟล์", "error");
        return;
      }

      const normalizedRows = rows.map(row => {
        const newRow: any = {};
        for (const key in row) {
          newRow[key.toLowerCase().trim()] = row[key];
        }
        return newRow;
      });

      const validRows = normalizedRows.filter(row => row.classroom_name);
      if (validRows.length === 0) {
        Swal.fire("ข้อผิดพลาด", "ไม่พบคอลัมน์ classroom_name หรือข้อมูลว่างทั้งหมด", "error");
        return;
      }

      Swal.fire({
        title: 'กำลังนำเข้าข้อมูล...',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      const res = await fetch("/api/classrooms/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ setting_id: selectedSettingId, items: validRows }),
      });

      const result = await res.json();
      if (res.ok && result.success) {
        await loadClassrooms(selectedSettingId, token);
        if (selectedSettingId === selectedSubjectSettingId) {
          await loadSubjectClassrooms(selectedSettingId, token);
        }
        await loadData(token);
        Swal.fire({
          icon: "success",
          title: "นำเข้าเสร็จสิ้น",
          text: `สร้างห้องเรียนใหม่: ${result.classroomsCreated} ห้อง, จับคู่นักเรียน: ${result.studentsAssigned} คน`,
          confirmButtonColor: "var(--primary)"
        });
      } else {
        Swal.fire("ข้อผิดพลาด", result.error || "เกิดข้อผิดพลาด", "error");
      }
    } catch (error) {
      console.error(error);
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถอ่านไฟล์ได้", "error");
    } finally {
      if (classroomFileInputRef.current) classroomFileInputRef.current.value = "";
    }
  };

  // =========================================
  // Classroom Management Handlers
  // =========================================
  const handleAddClassroom = async () => {
    if (!selectedSettingId || !token) return;

    const { value: formValues } = await Swal.fire({
      title: "เพิ่มชั้นเรียนใหม่",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-classroom-name" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อชั้นเรียน (หลัก) <span class="text-red-500">*</span></label>
            <input id="swal-classroom-name" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น M.1/3, ม.4/2">
          </div>
          <div>
            <label for="swal-classroom-name-thai" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อภาษาไทย (Thai Name)</label>
            <input id="swal-classroom-name-thai" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น มัธยมศึกษาปีที่ 1 ห้อง 3">
          </div>
          <div>
            <label for="swal-classroom-name-rumi" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Nama Melayu (Rumi)</label>
            <input id="swal-classroom-name-rumi" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="Contoh: Tingkatan 1 Kelas 3">
          </div>
          <div>
            <label for="swal-classroom-name-jawi" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Nama Melayu (جاوي/Jawi)</label>
            <input id="swal-classroom-name-jawi" dir="rtl" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="تيڠكتن ١ كلس ٣">
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-muted/40 cursor-pointer">
            <input id="swal-classroom-is-graduating" type="checkbox" class="w-4 h-4 mt-0.5 text-emerald-600 rounded border-border cursor-pointer">
            <div>
              <div class="text-xs font-bold text-foreground">🎓 เป็นชั้นสุดท้าย (ชั้นจบการศึกษา)</div>
              <div class="text-xs text-muted-foreground mt-0.5">กำหนดได้เพียง 1 ชั้นเรียนต่อเทอม (หากเลือกห้องนี้ ระบบจะยกเลิกชั้นจบเดิมให้อัตโนมัติ)</div>
            </div>
          </label>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      preConfirm: () => {
        const name = (document.getElementById("swal-classroom-name") as HTMLInputElement).value;
        const nameThai = (document.getElementById("swal-classroom-name-thai") as HTMLInputElement).value;
        const nameRumi = (document.getElementById("swal-classroom-name-rumi") as HTMLInputElement).value;
        const nameJawi = (document.getElementById("swal-classroom-name-jawi") as HTMLInputElement).value;
        const isGraduating = (document.getElementById("swal-classroom-is-graduating") as HTMLInputElement).checked;

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อชั้นเรียน!");
          return null;
        }

        return { name, nameThai, nameRumi, nameJawi, isGraduating };
      }
    });

    if (formValues) {
      const res = await fetch("/api/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: formValues.name.trim(),
          name_thai: formValues.nameThai.trim() || null,
          name_rumi: formValues.nameRumi.trim() || null,
          name_jawi: formValues.nameJawi.trim() || null,
          is_graduating: formValues.isGraduating,
          setting_id: selectedSettingId
        }),
      });
      if (res.ok) {
        await loadClassrooms(selectedSettingId, token);
        if (selectedSettingId === selectedSubjectSettingId) {
          await loadSubjectClassrooms(selectedSettingId, token);
        }
        Swal.fire({ icon: "success", title: "สำเร็จ", text: `เพิ่มชั้นเรียน ${formValues.name.trim()} เรียบร้อยแล้ว`, confirmButtonColor: "var(--primary)" });
      } else {
        Swal.fire("ข้อผิดพลาด", "เพิ่มไม่สำเร็จ กรุณาลองใหม่", "error");
      }
    }
  };

  const handleEditClassroom = async (classroom: any) => {
    if (!selectedSettingId || !token) return;

    const { value: formValues } = await Swal.fire({
      title: "แก้ไขชื่อชั้นเรียน",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-classroom-name" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อชั้นเรียน (หลัก) <span class="text-red-500">*</span></label>
            <input id="swal-classroom-name" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${classroom.name || ''}" placeholder="เช่น M.1/3, ม.4/2">
          </div>
          <div>
            <label for="swal-classroom-name-thai" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อภาษาไทย (Thai Name)</label>
            <input id="swal-classroom-name-thai" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${classroom.name_thai || ''}" placeholder="เช่น มัธยมศึกษาปีที่ 1 ห้อง 3">
          </div>
          <div>
            <label for="swal-classroom-name-rumi" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Nama Melayu (Rumi)</label>
            <input id="swal-classroom-name-rumi" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${classroom.name_rumi || ''}" placeholder="Contoh: Tingkatan 1 Kelas 3">
          </div>
          <div>
            <label for="swal-classroom-name-jawi" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Nama Melayu (جاوي/Jawi)</label>
            <input id="swal-classroom-name-jawi" dir="rtl" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" value="${classroom.name_jawi || ''}" placeholder="تيڠكتن ١ كلس ٣">
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-muted/40 cursor-pointer">
            <input id="swal-classroom-is-graduating" type="checkbox" class="w-4 h-4 mt-0.5 text-emerald-600 rounded border-border cursor-pointer" ${classroom.is_graduating ? "checked" : ""}>
            <div>
              <div class="text-xs font-bold text-foreground">🎓 เป็นชั้นสุดท้าย (ชั้นจบการศึกษา)</div>
              <div class="text-xs text-muted-foreground mt-0.5">กำหนดได้เพียง 1 ชั้นเรียนต่อเทอม (หากเลือกห้องนี้ ระบบจะยกเลิกชั้นจบเดิมให้อัตโนมัติ)</div>
            </div>
          </label>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      preConfirm: () => {
        const name = (document.getElementById("swal-classroom-name") as HTMLInputElement).value;
        const nameThai = (document.getElementById("swal-classroom-name-thai") as HTMLInputElement).value;
        const nameRumi = (document.getElementById("swal-classroom-name-rumi") as HTMLInputElement).value;
        const nameJawi = (document.getElementById("swal-classroom-name-jawi") as HTMLInputElement).value;
        const isGraduating = (document.getElementById("swal-classroom-is-graduating") as HTMLInputElement).checked;

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อชั้นเรียน!");
          return null;
        }

        return { name, nameThai, nameRumi, nameJawi, isGraduating };
      }
    });

    if (formValues) {
      const res = await fetch(`/api/classrooms/${classroom.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: formValues.name.trim(),
          name_thai: formValues.nameThai.trim() || null,
          name_rumi: formValues.nameRumi.trim() || null,
          name_jawi: formValues.nameJawi.trim() || null,
          is_graduating: formValues.isGraduating,
        }),
      });
      if (res.ok) {
        await loadClassrooms(selectedSettingId, token);
        if (selectedSettingId === selectedSubjectSettingId) {
          await loadSubjectClassrooms(selectedSettingId, token);
        }
        Swal.fire({ icon: "success", title: "สำเร็จ", text: "แก้ไขชื่อชั้นเรียนเรียบร้อยแล้ว", confirmButtonColor: "var(--primary)" });
      } else {
        Swal.fire("ข้อผิดพลาด", "แก้ไขไม่สำเร็จ กรุณาลองใหม่", "error");
      }
    }
  };

  const handleDeleteClassroom = async (id: string, name: string) => {
    if (!selectedSettingId || !token) return;

    const res = await Swal.fire({
      title: `ยืนยันการลบชั้นเรียน ${name}?`,
      text: "การลบจะส่งผลต่อนักเรียนที่อยู่ในชั้นเรียนนี้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)",
    });
    if (res.isConfirmed) {
      await fetch(`/api/classrooms/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      await loadClassrooms(selectedSettingId, token);
      if (selectedSettingId === selectedSubjectSettingId) {
        await loadSubjectClassrooms(selectedSettingId, token);
      }
      Swal.fire("ลบสำเร็จ", `ลบชั้นเรียน ${name} เรียบร้อยแล้ว`, "success");
    }
  };

  const handleBulkDeleteClassrooms = async () => {
    if (selectedClassroomIds.length === 0 || !selectedSettingId || !token) return;

    const res = await Swal.fire({
      title: `ยืนยันการลบชั้นเรียน ${selectedClassroomIds.length} รายการ?`,
      text: "การลบจะส่งผลต่อนักเรียนที่อยู่ในชั้นเรียนนี้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบทั้งหมด",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });

    if (res.isConfirmed) {
      Swal.fire({
        title: 'กำลังลบข้อมูล...',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
      let successCount = 0;
      for (const id of selectedClassroomIds) {
        const dRes = await fetch(`/api/classrooms/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
        if (dRes.ok) successCount++;
      }

      await loadClassrooms(selectedSettingId, token);
      if (selectedSettingId === selectedSubjectSettingId) {
        await loadSubjectClassrooms(selectedSettingId, token);
      }
      setSelectedClassroomIds([]);
      Swal.fire("ลบสำเร็จ", `ลบชั้นเรียน ${successCount} รายการเรียบร้อยแล้ว`, "success");
    }
  };

  // =========================================
  // Student Management Handlers
  // =========================================
  const handleAddStudent = async () => {
    const classroomOptions = `<option value="">-- ไม่มีชั้นเรียน --</option>` + classrooms.map(c =>
      `<option value="${c.id}">${c.name}</option>`
    ).join("");

    const { value: formValues } = await Swal.fire({
      title: "เพิ่มนักเรียนใหม่",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-student-id" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">รหัสนักเรียน (Student ID) <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-student-id" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น S006">
          </div>
          <div>
            <label for="swal-student-name" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อ-นามสกุล <span class="text-red-500 dark:text-red-400">*</span></label>
            <input id="swal-student-name" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground placeholder-gray-400 shadow-sm" placeholder="เช่น นายสมศักดิ์ รักดี">
          </div>
          <div>
            <label for="swal-student-gender" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">เพศ</label>
            <select id="swal-student-gender" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm">
              <option value="">-- ไม่ระบุ --</option>
              <option value="male">ชาย</option>
              <option value="female">หญิง</option>
            </select>
          </div>
          <div>
            <label for="swal-student-classroom" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชั้นเรียน <span class="text-red-500 dark:text-red-400">*</span></label>
            <select id="swal-student-classroom" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm">
              ${classroomOptions}
            </select>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      preConfirm: () => {
        const studentId = (document.getElementById("swal-student-id") as HTMLInputElement).value;
        const name = (document.getElementById("swal-student-name") as HTMLInputElement).value;
        const gender = (document.getElementById("swal-student-gender") as HTMLSelectElement).value;
        const classroomId = (document.getElementById("swal-student-classroom") as HTMLSelectElement).value;

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อ-นามสกุล");
          return null;
        }

        return { studentId, name, gender: gender || null, classroomId: classroomId || null };
      }
    });

    if (formValues) {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ student_id: formValues.studentId.trim(), name: formValues.name.trim(), gender: formValues.gender, classroom_id: formValues.classroomId, setting_id: selectedSettingId }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        Swal.fire("ข้อผิดพลาด", errorData.error || "เพิ่มนักเรียนไม่สำเร็จ", "error");
        return;
      }
      if (token) loadData(token);
      Swal.fire({ icon: "success", title: "สำเร็จ", text: "เพิ่มข้อมูลนักเรียนเรียบร้อยแล้ว", confirmButtonColor: "var(--primary)" });
    }
  };

  const handleUpdateStudentNumber = async (studentId: string, newNumber: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/students`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: studentId, student_number: newNumber, setting_id: selectedSettingId }),
      });
      if (res.ok) {
        setStudents(prev => prev.map(s => s.id === studentId ? { ...s, student_number: newNumber === "" ? null : Number(newNumber) } : s));
      } else {
        const err = await res.json();
        Swal.fire("ข้อผิดพลาด", err.error || "ไม่สามารถอัปเดตเลขที่ได้", "error");
        await loadData(token);
      }
    } catch (e) {
      Swal.fire("ข้อผิดพลาด", "การเชื่อมต่อขัดข้อง", "error");
      await loadData(token);
    }
  };

  const handleRandomStudentNumbers = async () => {
    const studentsInView = filteredStudents;
    if (studentsInView.length === 0) return;

    const { isConfirmed } = await Swal.fire({
      title: "🎲 Random เลขที่",
      html: `<div style="text-align:center;line-height:1.8">จะกำหนดเลขที่ <b>1–${studentsInView.length}</b> แบบสุ่ม<br>ให้นักเรียน <b>${studentsInView.length}</b> คนที่แสดงอยู่<br><span style="color:#64748b;font-size:13px">(จะเขียนทับเลขที่เดิม)</span></div>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "🎲 Random เลย!",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--primary)",
    });
    if (!isConfirmed) return;

    // Fisher–Yates shuffle
    const nums = Array.from({ length: studentsInView.length }, (_, i) => i + 1);
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }

    // Build map of new numbers and update state immediately
    const numberMap: Record<string, number> = {};
    for (let i = 0; i < studentsInView.length; i++) {
      numberMap[studentsInView[i].id] = nums[i];
    }
    setStudents(prev => prev.map(s => numberMap[s.id] !== undefined ? { ...s, student_number: numberMap[s.id] } : s));

    let failed = 0;
    for (let i = 0; i < studentsInView.length; i++) {
      try {
        const res = await fetch(`/api/students`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ id: studentsInView[i].id, student_number: nums[i], setting_id: selectedSettingId }),
        });
        if (!res.ok) { failed++; }
      } catch { failed++; }
    }

    if (failed === 0) {
      Swal.fire({ icon: "success", title: "Random เลขที่สำเร็จ!", timer: 1500, showConfirmButton: false });
    } else {
      Swal.fire("คำเตือน", `Random เสร็จแล้ว แต่มี ${failed} รายการที่อัปเดตไม่สำเร็จ`, "warning");
      if (token && selectedSettingId) loadStudents(selectedSettingId, token);
    }
  };

  const handleEditStudent = async (student: DBStudent) => {
    const classroomOptions = `<option value="" ${!student.classroom_id ? 'selected' : ''}>-- ไม่มีชั้นเรียน --</option>` + classrooms.map(c =>
      `<option value="${c.id}" ${c.id === student.classroom_id ? 'selected' : ''}>${c.name}</option>`
    ).join("");

    const { value: formValues } = await Swal.fire({
      title: "แก้ไขข้อมูลนักเรียน",
      html: `
        <div class="space-y-4 text-left mt-4">
          <div>
            <label for="swal-student-id" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">รหัสนักเรียน (Student ID) <span class="text-red-500">*</span></label>
            <input id="swal-student-id" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm" value="${student.student_id || ''}">
          </div>
          <div>
            <label for="swal-student-name" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชื่อ-นามสกุล <span class="text-red-500">*</span></label>
            <input id="swal-student-name" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm" value="${student.name || ''}">
          </div>
          <div>
            <label for="swal-student-gender" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">เพศ</label>
            <select id="swal-student-gender" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm">
              <option value="" ${!student.gender ? 'selected' : ''}>-- ไม่ระบุ --</option>
              <option value="male" ${student.gender === 'male' ? 'selected' : ''}>ชาย</option>
              <option value="female" ${student.gender === 'female' ? 'selected' : ''}>หญิง</option>
            </select>
          </div>
          <div>
            <label for="swal-student-classroom" class="block text-xs font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">ชั้นเรียน</label>
            <select id="swal-student-classroom" class="w-full px-4 py-3 rounded-xl border border-border bg-card focus:ring-2 focus:ring-indigo-400 outline-none transition-all text-sm font-semibold text-foreground shadow-sm">
              ${classroomOptions}
            </select>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-3xl border border-border/50 p-4 sm:p-6 md:p-8 shadow-xl bg-card max-w-md w-[92vw] sm:w-full",
        title: "text-2xl font-extrabold text-foreground mb-4",
        confirmButton: "bg-[var(--accent)] hover:opacity-90 text-[var(--accent-foreground)] font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer mr-3",
        cancelButton: "bg-muted hover:bg-muted text-muted-foreground font-bold px-6 py-3 rounded-xl transition-all text-sm cursor-pointer"
      },
      preConfirm: () => {
        const studentId = (document.getElementById("swal-student-id") as HTMLInputElement).value;
        const name = (document.getElementById("swal-student-name") as HTMLInputElement).value;
        const gender = (document.getElementById("swal-student-gender") as HTMLSelectElement).value;
        const classroomId = (document.getElementById("swal-student-classroom") as HTMLSelectElement).value;

        if (!studentId?.trim()) {
          Swal.showValidationMessage("กรุณากรอกรหัสนักเรียน");
          return null;
        }

        if (!name?.trim()) {
          Swal.showValidationMessage("กรุณากรอกชื่อ-นามสกุล");
          return null;
        }

        return { studentId: studentId.trim(), name: name.trim(), gender: gender || null, classroomId: classroomId || null };
      }
    });

    if (formValues) {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          student_id: formValues.studentId,
          name: formValues.name,
          gender: formValues.gender,
          classroom_id: formValues.classroomId,
          setting_id: selectedSettingId,
          status: student.status || "active",
          graduation_year: student.graduation_year ?? null,
          graduation_date: student.graduation_date ?? null,
          status_note: student.status_note ?? null,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        Swal.fire("ข้อผิดพลาด", errorData.error || "แก้ไขนักเรียนไม่สำเร็จ", "error");
        return;
      }
      if (token) loadData(token);
      Swal.fire({ icon: "success", title: "สำเร็จ", text: "แก้ไขข้อมูลนักเรียนเรียบร้อยแล้ว", confirmButtonColor: "var(--primary)" });
    }
  };

  const handleDeleteStudent = async (id: string, name: string) => {
    const res = await Swal.fire({
      title: `ยืนยันการลบนักเรียน ${name}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (res.isConfirmed) {
      await fetch(`/api/students/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (token) loadData(token);
      Swal.fire("ลบสำเร็จ", `ลบข้อมูลนักเรียน ${name} เรียบร้อยแล้ว`, "success");
    }
  };

  // =========================================
  // Subject Management Handlers
  // =========================================
  const handleAddSubject = () => {
    setSubjectModalMode("add");
    setEditingSubject(null);
    setSubjectName("");
    setSubjectTeacherIds([]);
    setSubjectClassroomIds([]);
    setScoreDisabledClassroomIds([]);
    setSubjectSettingId(selectedSubjectSettingId);
    setSubjectMidtermMax(50);
    setSubjectFinalMax(50);
    setSubjectType("main");
    setSubjectHasScore(true);
    setSubjectCreditHours(1);
    setValidationError("");
    setIsSubjectModalOpen(true);
  };

  const handleEditSubject = (subject: DBSubject) => {
    setSubjectModalMode("edit");
    setEditingSubject(subject);
    setSubjectName(subject.name);
    const ids = subject.teacher_ids && subject.teacher_ids.length > 0
      ? subject.teacher_ids
      : subject.teacher_id ? [subject.teacher_id] : [];
    setSubjectTeacherIds(ids);
    setSubjectClassroomIds(subject.classroom_ids || []);
    setScoreDisabledClassroomIds(subject.score_disabled_classroom_ids || []);
    setSubjectSettingId(subject.setting_id ?? selectedSubjectSettingId);
    setSubjectMidtermMax(subject.midterm_max_score ?? 50);
    setSubjectFinalMax(subject.final_max_score ?? 50);
    setSubjectType(subject.subject_type ?? "main");
    setSubjectHasScore(
      (subject.subject_type ?? "main") !== "activity" ||
      (Number(subject.midterm_max_score) + Number(subject.final_max_score)) > 0
    );
    setSubjectCreditHours(Number(subject.credit_hours ?? 1));
    setValidationError("");
    setIsSubjectModalOpen(true);
  };

  const handleSaveSubjectSubmit = async () => {
    if (!subjectName.trim()) {
      setValidationError("กรุณากรอกชื่อวิชาเรียน");
      return;
    }

    const body: Record<string, unknown> = {
      name: subjectName.trim(),
      teacher_ids: subjectTeacherIds,
      classroom_ids: subjectClassroomIds,
      score_disabled_classroom_ids: scoreDisabledClassroomIds,
      setting_id: subjectSettingId || null,
      midterm_max_score: subjectType === "activity" && !subjectHasScore ? 0 : subjectMidtermMax,
      final_max_score: subjectType === "activity" && !subjectHasScore ? 0 : subjectFinalMax,
      subject_type: subjectType,
      credit_hours: subjectType === "main" ? subjectCreditHours : 1,
    };

    const url = subjectModalMode === "edit" && editingSubject ? `/api/subjects/${editingSubject.id}` : "/api/subjects";
    const method = subjectModalMode === "edit" ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setValidationError(err.error || "บันทึกไม่สำเร็จ กรุณาลองใหม่");
      return;
    }

    setIsSubjectModalOpen(false);
    if (token && selectedSubjectSettingId) {
      await Promise.all([
        loadSubjects(selectedSubjectSettingId, token),
        loadScheduleEntries(selectedSubjectSettingId, token),
      ]);
    }
    Swal.fire({
      icon: "success",
      title: subjectModalMode === "add" ? "เพิ่มวิชาสำเร็จ" : "แก้ไขวิชาสำเร็จ",
      text: subjectModalMode === "add" ? "เพิ่มวิชาเรียนในระบบเรียบร้อยแล้ว" : "อัปเดตวิชาเรียนเรียบร้อยแล้ว",
      confirmButtonColor: "var(--primary)"
    });
  };

  const handleDeleteSubject = async (id: string, name: string) => {
    const res = await Swal.fire({
      title: `ยืนยันการลบวิชาเรียน ${name}?`,
      text: "การลบวิชานี้จะไม่ลบผลการเรียนที่มีอยู่แล้ว แต่อาจส่งผลต่อการจัดการในอนาคต",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (res.isConfirmed) {
      await fetch(`/api/subjects/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (token && selectedSubjectSettingId) {
        await Promise.all([
          loadSubjects(selectedSubjectSettingId, token),
          loadScheduleEntries(selectedSubjectSettingId, token),
        ]);
      }
      Swal.fire("ลบสำเร็จ", `ลบวิชาเรียน ${name} เรียบร้อยแล้ว`, "success");
    }
  };

  const updatePeriodField = (index: number, field: "start_time" | "end_time" | "label" | "is_break", value: string | boolean) => {
    setSchedulePeriods(prev => prev.map((p, i) => i === index ? { ...p, [field]: value } : p));
  };

  const handleAddPeriod = async () => {
    if (!selectedSubjectSettingId || !token) return;
    const res = await fetch("/api/schedule-periods", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ setting_id: selectedSubjectSettingId, start_time: "08:00", end_time: "08:50" }),
    });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "เพิ่มคาบเรียนไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
      return;
    }
    const newPeriod = await res.json();
    setSchedulePeriods(prev => [...prev, newPeriod]);
  };

  const handleSavePeriod = async (period: SchedulePeriod) => {
    if (!token) return;
    const res = await fetch(`/api/schedule-periods/${period.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ period_no: Number(period.period_no), start_time: period.start_time, end_time: period.end_time, label: period.label || null, is_break: period.is_break || false }),
    });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
      return;
    }
    Swal.fire({ icon: "success", title: "บันทึกแล้ว", timer: 1200, showConfirmButton: false });
    if (selectedSubjectSettingId) loadScheduleEntries(selectedSubjectSettingId, token);
  };

  const handleDeletePeriod = async (periodId: string) => {
    const result = await Swal.fire({
      title: "ลบคาบเรียนนี้?",
      text: "ตารางสอนที่ผูกกับคาบนี้จะถูกลบไปด้วย",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });
    if (!result.isConfirmed || !token) return;
    const res = await fetch(`/api/schedule-periods/${periodId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "ลบไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
      return;
    }
    setSchedulePeriods(prev => prev.filter(p => p.id !== periodId));
    setScheduleEntries(prev => prev.filter(e => e.period_id !== periodId));
  };

  const handleScheduleCellChange = async (day: number, periodId: string, subjectId: string, existingEntryId?: string) => {
    if (!token || !selectedSubjectSettingId || !scheduleClassroomId) return;

    if (!subjectId) {
      if (existingEntryId) {
        const res = await fetch(`/api/schedules/${existingEntryId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) {
          Swal.fire({ icon: "error", title: "ลบไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
          return;
        }
        setScheduleEntries(prev => prev.filter(e => e.id !== existingEntryId));
      }
      return;
    }

    const subj = subjectsList.find(s => s.id === subjectId);
    const autoTeacherId = subj?.teacher_ids?.length === 1 ? subj.teacher_ids[0] : null;

    const res = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        setting_id: selectedSubjectSettingId,
        classroom_id: scheduleClassroomId,
        subject_id: subjectId,
        day_of_week: day,
        period_id: periodId,
        teacher_id: autoTeacherId,
      }),
    });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
      return;
    }
    const saved = await res.json();
    const period = schedulePeriods.find(p => p.id === periodId);
    const classroom = subjectClassrooms.find(c => c.id === scheduleClassroomId);
    const autoTeacher = autoTeacherId ? users.find(u => u.id === autoTeacherId) : null;
    const newEntry: ScheduleEntry = {
      id: saved.id,
      classroom_id: scheduleClassroomId,
      classroom_name: classroom?.name || "",
      subject_id: subjectId,
      subject_name: subj?.name || "",
      teacher_id: autoTeacherId,
      teacher_name: autoTeacher?.username || null,
      teacher_names: subj?.teacher_names || (subj?.teacher_name ? [subj.teacher_name] : []),
      day_of_week: day,
      period_id: periodId,
      period_no: period?.period_no ?? 0,
      start_time: period?.start_time || "",
      end_time: period?.end_time || "",
      label: period?.label || null,
    };
    setScheduleEntries(prev => [
      ...prev.filter(e => !(e.classroom_id === scheduleClassroomId && Number(e.day_of_week) === day && e.period_id === periodId)),
      newEntry,
    ]);
  };

  const handleScheduleTeacherChange = async (day: number, periodId: string, subjectId: string, teacherId: string | null, existingEntryId?: string) => {
    if (!token || !selectedSubjectSettingId || !scheduleClassroomId) return;

    const res = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        setting_id: selectedSubjectSettingId,
        classroom_id: scheduleClassroomId,
        subject_id: subjectId,
        day_of_week: day,
        period_id: periodId,
        teacher_id: teacherId || null,
      }),
    });
    if (!res.ok) {
      Swal.fire({ icon: "error", title: "บันทึกครูไม่สำเร็จ", confirmButtonColor: "var(--primary)" });
      return;
    }
    const saved = await res.json();
    const overrideTeacher = teacherId ? users.find(u => u.id === teacherId) : null;
    setScheduleEntries(prev => prev.map(e =>
      e.id === (existingEntryId || saved.id)
        ? { ...e, id: saved.id, teacher_id: teacherId, teacher_name: overrideTeacher?.username || null }
        : e
    ));
  };

  function getSubjectDisplayName(
    sub: DBSubject | { name: string; name_thai?: string; name_rumi?: string; name_jawi?: string } | undefined | null,
    lang?: "th" | "ms-rumi" | "ms-jawi" | string
  ): string {
    if (!sub) return "";
    if (lang === "ms-rumi" && sub.name_rumi && sub.name_rumi.trim()) {
      return sub.name_rumi.trim();
    }
    if (lang === "ms-jawi" && sub.name_jawi && sub.name_jawi.trim()) {
      return sub.name_jawi.trim();
    }
    if (lang === "th" && sub.name_thai && sub.name_thai.trim()) {
      return sub.name_thai.trim();
    }
    return sub.name || "";
  }

  function getClassroomDisplayName(
    classroom: any,
    lang?: "th" | "ms-rumi" | "ms-jawi" | string
  ): string {
    return getClassroomName(classroom, (lang as any) || "th");
  }

  const handleUpdateTeacherColor = async (teacherId: string, color: string) => {
    try {
      const res = await fetch(`/api/users/${teacherId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ color }),
      });
      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === teacherId ? { ...u, color } : u));
      }
    } catch (e) {
      console.error("Failed to update teacher color", e);
    }
  };

  const handleExportSchedule = (type: "overview" | "classroom" | "teacher") => {
    if (!selectedSubjectSettingId || schedulePeriods.length === 0) return;
    const setting = settingsList.find((s: any) => s.id === selectedSubjectSettingId);

    const langDir = exportLanguage === "ms-jawi" ? "rtl" : "ltr";
    const alignLeftOrRight = exportLanguage === "ms-jawi" ? "right" : "left";

    const getLocalizedText = (key: string) => {
      const dict: Record<string, { th: string; rumi: string; jawi: string }> = {
        "คาบ": { th: "คาบ", rumi: "Masa", jawi: "وقتو" },
        "พักเบรก": { th: "พักเบรก", rumi: "Rehat", jawi: "ريحة" },
        "พัก": { th: "พัก", rumi: "Rehat", jawi: "ريحة" },
        "ห้อง": { th: "ห้อง", rumi: "Kelas", jawi: "كلس" },
        "วัน": { th: "วัน", rumi: "Hari ", jawi: "هاري " },
        "อ.": { th: "อ.", rumi: "Cikgu ", jawi: "چيقڬو " },
        "สีครูผู้สอน": { th: "สีครูผู้สอน", rumi: "Warna Guru", jawi: "ورنا ڬورو" },
        "ภาพรวมตารางเรียน": { th: "ภาพรวมตารางเรียน", rumi: "Jadual Keseluruhan", jawi: "جادوال كستلوروهن" },
        "ตารางเรียนรายชั้น": { th: "ตารางเรียนรายชั้น", rumi: "Jadual Mengikut Kelas", jawi: "جادوال مڠيكوت كلس" },
        "ตารางสอนรายครู": { th: "ตารางสอนรายครู", rumi: "Jadual Mengikut Guru", jawi: "جادوال مڠيكوت ڬورو" },
        "ครู": { th: "ครู", rumi: "Guru", jawi: "ڬورو" },
        "ออกรายงาน ณ": { th: "ออกรายงาน ณ", rumi: "Dikeluarkan pada", jawi: "دكلواركن ڤد" },
        "พิมพ์ / บันทึก PDF": { th: "พิมพ์ / บันทึก PDF", rumi: "Cetak / Simpan PDF", jawi: "چيتق / سيمڤن PDF" },
        "ขนาดตัวอักษร:": { th: "ขนาดตัวอักษร:", rumi: "Saiz Font:", jawi: "ساءيز فونت:" },
        "เทอม": { th: "เทอม", rumi: "Penggal", jawi: "ڤڠگل" }
      };
      if (exportLanguage === "ms-rumi") return dict[key]?.rumi || key;
      if (exportLanguage === "ms-jawi") return dict[key]?.jawi || key;
      return dict[key]?.th || key;
    };

    const getLocalizedDay = (val: number) => {
      const th = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
      const rumi = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
      const jawi = ["أحد", "إثنين", "ثلاث", "رابو", "خميس", "جمعة", "سبت"];
      if (exportLanguage === "ms-rumi") return rumi[val];
      if (exportLanguage === "ms-jawi") return jawi[val];
      return th[val];
    };

    const settingTitle = setting ? `${getLocalizedText("เทอม")} ${setting.term}/${setting.academic_year}` : "";

    // Use one clearly different base colour per teacher. After the curated
    // colours are used, the golden-angle sequence keeps new colours apart.
    const teacherColors = [
      { bg: "#1d4ed8", text: "#eff6ff", border: "#1e40af" }, // น้ำเงิน
      { bg: "#c2410c", text: "#fff7ed", border: "#9a3412" }, // ส้ม
      { bg: "#047857", text: "#ecfdf5", border: "#065f46" }, // เขียว
      { bg: "#7e22ce", text: "#faf5ff", border: "#6b21a8" }, // ม่วง
      { bg: "#a16207", text: "#fefce8", border: "#854d0e" }, // เหลืองทอง
      { bg: "#0369a1", text: "#f0f9ff", border: "#075985" }, // ฟ้า
      { bg: "#a21caf", text: "#fdf4ff", border: "#86198f" }, // ฟูเชีย
      { bg: "#3f6212", text: "#f7fee7", border: "#365314" }, // มะกอก
      { bg: "#b91c1c", text: "#fef2f2", border: "#991b1b" }, // แดง
      { bg: "#0f766e", text: "#f0fdfa", border: "#115e59" }, // เทอร์ควอยซ์
      { bg: "#78350f", text: "#fffbeb", border: "#451a03" }, // น้ำตาล
      { bg: "#3730a3", text: "#eef2ff", border: "#312e81" }, // คราม
      { bg: "#9f1239", text: "#fff1f2", border: "#881337" }, // กุหลาบเข้ม
      { bg: "#334155", text: "#f8fafc", border: "#1e293b" }, // เทาเข้ม
      { bg: "#be123c", text: "#fff1f2", border: "#9f1239" }, // แดงเชอร์รี่
      { bg: "#155e75", text: "#ecfeff", border: "#164e63" }, // น้ำทะเลเข้ม
    ];
    const getTeacherColor = (index: number) => {
      if (teacherColors[index]) return teacherColors[index];
      const hue = Math.round(((index - teacherColors.length) * 137.508 + 15) % 360);
      return { bg: `hsl(${hue} 70% 32%)`, text: "#ffffff", border: `hsl(${hue} 72% 23%)` };
    };
    const colorMap = new Map<string, { bg: string; text: string; border: string }>();
    const teacherLabels = new Map<string, string>();
    const getTeacherIdentity = (entry: ScheduleEntry | undefined) => {
      if (!entry) return null;
      const teacherName = entry.teacher_name || (entry.teacher_names?.length === 1 ? entry.teacher_names[0] : "");
      if (entry.teacher_id) {
        return { key: `id:${entry.teacher_id}`, label: teacherName || entry.teacher_id };
      }
      if (teacherName) {
        const matchedTeacher = users.find((user: DBUser) => user.role === "teacher" && user.username === teacherName);
        return matchedTeacher
          ? { key: `id:${matchedTeacher.id}`, label: teacherName }
          : { key: `name:${teacherName}`, label: teacherName };
      }
      return null;
    };
    let ci = 0;
    scheduleEntries.forEach(e => {
      const teacher = getTeacherIdentity(e);
      if (teacher && !colorMap.has(teacher.key)) {
        const teacherId = teacher.key.startsWith("id:") ? teacher.key.slice(3) : null;
        const matchedUser = users.find((u: DBUser) => (teacherId && u.id === teacherId) || u.username === teacher.label);
        colorMap.set(teacher.key, resolveTeacherColor(matchedUser?.color, ci++));
        teacherLabels.set(teacher.key, teacher.label);
      }
    });

    const cellStyle = (entry: ScheduleEntry | undefined) => {
      if (!entry) return "";
      const teacher = getTeacherIdentity(entry);
      const c = teacher ? colorMap.get(teacher.key) : null;
      return c ? `background:${c.bg};border-color:${c.border};` : "background:#f9fafb;border-color:#e5e7eb;";
    };
    const cellTextColor = (entry: ScheduleEntry | undefined) => {
      const teacher = getTeacherIdentity(entry);
      return (teacher ? colorMap.get(teacher.key)?.text : null) || "#374151";
    };

    const thStyle = "padding:8px 6px;background:#0f172a;color:#f8fafc;font-size:13px;font-weight:700;text-align:center;border:1px solid #334155;";
    const dayColHeader = `<th style="${thStyle}text-align:${alignLeftOrRight};width:96px;">${getLocalizedText("วัน")} / ${getLocalizedText("คาบ")}</th>`;
    const periodColHeaders = schedulePeriods.map(p => {
      if (p.is_break) {
        return `<th style="${thStyle}background:#334155;width:62px;font-size:12px;">
          <div>${p.label || getLocalizedText("พัก")}</div>
          <div style="font-size:10px;opacity:0.8;font-weight:400;margin-top:2px;">${p.start_time}–${p.end_time}</div>
        </th>`;
      }
      return `<th style="${thStyle}">
        ${p.label ? `<div style="font-size:10px;color:#fbbf24;font-weight:700;">${p.label}</div>` : ""}
        <div>${getLocalizedText("คาบ")} ${p.period_no}</div>
        <div style="font-size:11px;opacity:0.8;font-weight:400;margin-top:2px;">${p.start_time}–${p.end_time}</div>
      </th>`;
    }).join("");

    const cellFontSize = ACTIVE_DAYS.length <= 3 ? "16px" : ACTIVE_DAYS.length <= 5 ? "14px" : "13px";
    const subFontSize = ACTIVE_DAYS.length <= 3 ? "13px" : "11px";
    const rowPadding = ACTIVE_DAYS.length <= 3 ? "16px 6px" : ACTIVE_DAYS.length <= 5 ? "10px 5px" : "7px 4px";

    const buildClassroomTable = (cid: string, cname: string) => {
      const rows = ACTIVE_DAYS.map(d => {
        const dayCell = `<td dir="auto" style="padding:${rowPadding};background:#f8fafc;border:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;white-space:nowrap;vertical-align:middle;text-align:${alignLeftOrRight};">${getLocalizedDay(d.value)}</td>`;
        const cells = schedulePeriods.map(p => {
          if (p.is_break) {
            return `<td style="padding:6px 4px;text-align:center;background:#f1f5f9;border:1px solid #cbd5e1;color:#475569;font-size:12px;font-weight:600;vertical-align:middle;">${p.label || getLocalizedText("พัก")}</td>`;
          }
          const e = scheduleEntries.find(x => x.classroom_id === cid && Number(x.day_of_week) === d.value && x.period_id === p.id);
          if (!e) return `<td style="border:1px solid #e2e8f0;background:#fff;"></td>`;
          const tc = cellTextColor(e);
          const tDisplay = e.teacher_name || (e.teacher_names?.join(", ") || "");
          const subObj = subjectsList.find(s => s.id === e.subject_id || s.name === e.subject_name);
          const subDisplayName = getSubjectDisplayName(subObj || { name: e.subject_name }, exportLanguage);
          return `<td style="padding:${rowPadding};border:1px solid;${cellStyle(e)}text-align:center;vertical-align:middle;">
            <div dir="auto" style="font-size:${cellFontSize};font-weight:800;line-height:1.25;color:${tc};">${subDisplayName}</div>
            ${tDisplay ? `<div dir="auto" style="font-size:${subFontSize};color:${tc};opacity:0.9;margin-top:3px;">${getLocalizedText("อ.")}${tDisplay}</div>` : ""}
          </td>`;
        }).join("");
        return `<tr>${dayCell}${cells}</tr>`;
      }).join("");
      return `<div class="schedule-sheet" style="margin-bottom:24px;">
        <div dir="auto" style="padding:10px 16px;background:#0f172a;color:#f8fafc;font-size:20px;font-weight:800;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;">
          <span>${getLocalizedText("ห้อง")} ${cname}</span>
          <span style="font-size:13px;font-weight:600;opacity:0.8;">${settingTitle}</span>
        </div>
        <table style="width:100%;border-collapse:collapse;font-family:inherit;table-layout:fixed;">
          <thead><tr>${dayColHeader}${periodColHeaders}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    };

    const legend = colorMap.size > 0 ? `<div style="margin-bottom:16px;padding:12px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
      <div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px;">${getLocalizedText("สีครูผู้สอน")}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">${Array.from(colorMap.entries()).map(([teacherKey, c]) =>
      `<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:20px;background:${c.bg};border:1px solid ${c.border};color:${c.text};font-size:13px;font-weight:600;">
          <span style="width:10px;height:10px;border-radius:50%;background:${c.text};flex-shrink:0;"></span>${teacherLabels.get(teacherKey) || "-"}
        </span>`).join("")}
      </div>
    </div>` : "";

    let body = "";
    let docTitle = "";
    // Sort classrooms: alphabetical names first, then numeric names
    const sortedClassrooms = [...subjectClassrooms].sort((a, b) => {
      const aStartsWithLetter = /^[a-zA-Zก-๙]/.test(a.name);
      const bStartsWithLetter = /^[a-zA-Zก-๙]/.test(b.name);
      const aStartsWithDigit = /^[0-9]/.test(a.name);
      const bStartsWithDigit = /^[0-9]/.test(b.name);
      if (aStartsWithLetter && bStartsWithDigit) return -1;
      if (aStartsWithDigit && bStartsWithLetter) return 1;
      return a.name.localeCompare(b.name, 'th');
    });

    if (type === "overview") {
      docTitle = `${getLocalizedText("ภาพรวมตารางเรียน")} · ${settingTitle}`;
      const thBase = "padding:6px 8px;background:#1e293b;color:#f8fafc;font-size:13px;font-weight:700;text-align:center;border:1px solid #334155;";
      const dayTables = ACTIVE_DAYS.map(day => {
        const dayEnts = scheduleEntries.filter(e => Number(e.day_of_week) === day.value);
        if (dayEnts.length === 0) return "";
        const periodCols = schedulePeriods.map(p => {
          if (p.is_break) {
            return `<th style="${thBase}background:#334155;width:80px;font-size:12px;">${p.label || getLocalizedText("พัก")}</th>`;
          }
          return `<th style="${thBase}min-width:100px;">
            ${p.label ? `<div style="font-size:11px;color:#fbbf24;font-weight:700;">${p.label}</div>` : ""}
            <div>${getLocalizedText("คาบ")} ${p.period_no}</div>
            <div style="font-size:11px;opacity:0.65;font-weight:400;">${p.start_time}–${p.end_time}</div>
          </th>`;
        }).join("");
        const classroomRows = sortedClassrooms.map(c => {
          const cells = schedulePeriods.map(p => {
            if (p.is_break) {
              return `<td style="background:#e2e8f0;border:1px solid #cbd5e1;width:80px;text-align:center;font-size:12px;color:#64748b;">${p.label || getLocalizedText("พัก")}</td>`;
            }
            const e = dayEnts.find(x => x.classroom_id === c.id && x.period_id === p.id);
            if (!e) return `<td style="border:1px solid #f1f5f9;min-width:100px;"></td>`;
            const cs = cellStyle(e); const tc = cellTextColor(e);
            const tDisplay = e.teacher_name || (e.teacher_names?.join(", ") || "");
            const subObj = subjectsList.find(s => s.id === e.subject_id || s.name === e.subject_name);
            const subDisplayName = getSubjectDisplayName(subObj || { name: e.subject_name }, exportLanguage);
            return `<td style="padding:5px 6px;border:1px solid;${cs}text-align:center;vertical-align:middle;">
              <div dir="auto" style="font-size:14px;font-weight:700;color:${tc};">${subDisplayName}</div>
              ${tDisplay ? `<div dir="auto" style="font-size:12px;color:${tc};opacity:0.75;">${tDisplay}</div>` : ""}
            </td>`;
          }).join("");
          return `<tr>
            <td dir="auto" style="padding:6px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#0f172a;white-space:nowrap;">${getClassroomDisplayName(c, exportLanguage)}</td>
            ${cells}
          </tr>`;
        }).join("");
        return `<div style="margin-bottom:28px;">
          <div dir="auto" style="padding:8px 14px;background:#0f172a;color:#f8fafc;font-size:16px;font-weight:800;border-radius:6px 6px 0 0;text-align:${alignLeftOrRight};">${getLocalizedText("วัน")}${getLocalizedDay(day.value)}</div>
          <table style="width:100%;border-collapse:collapse;">
            <thead><tr>
              <th style="${thBase}text-align:${alignLeftOrRight};min-width:90px;">${getLocalizedText("ห้อง")}</th>
              ${periodCols}
            </tr></thead>
            <tbody>${classroomRows}</tbody>
          </table>
        </div>`;
      }).join("");
      body = legend + dayTables;
    } else if (type === "classroom") {
      docTitle = `${getLocalizedText("ตารางเรียนรายชั้น")} · ${settingTitle}`;
      body = sortedClassrooms.map((c) =>
        buildClassroomTable(c.id, getClassroomDisplayName(c, exportLanguage))
      ).join("");
    } else {
      docTitle = `${getLocalizedText("ตารางสอนรายครู")} · ${settingTitle}`;
      body = users.filter((u: DBUser) => u.role === "teacher").map((teacher: DBUser) => {
        const te = scheduleEntries.filter(e =>
          e.teacher_id === teacher.id ||
          (!e.teacher_id && e.teacher_names?.includes(teacher.username))
        );
        if (te.length === 0) return "";
        const rows = ACTIVE_DAYS.map(d => {
          const dayCell = `<td dir="auto" style="padding:${rowPadding};background:#f8fafc;border:1px solid #cbd5e1;font-size:15px;font-weight:800;color:#0f172a;white-space:nowrap;vertical-align:middle;text-align:${alignLeftOrRight};">${getLocalizedDay(d.value)}</td>`;
          const cells = schedulePeriods.map(p => {
            if (p.is_break) {
              return `<td style="padding:6px 4px;text-align:center;background:#f1f5f9;border:1px solid #cbd5e1;color:#475569;font-size:12px;font-weight:600;vertical-align:middle;">${p.label || getLocalizedText("พัก")}</td>`;
            }
            const e = te.find(x => Number(x.day_of_week) === d.value && x.period_id === p.id);
            if (!e) return `<td style="border:1px solid #e2e8f0;background:#fff;"></td>`;
            const subObj = subjectsList.find(s => s.id === e.subject_id || s.name === e.subject_name);
            const subDisplayName = getSubjectDisplayName(subObj || { name: e.subject_name }, exportLanguage);
            return `<td style="padding:${rowPadding};border:1px solid #93c5fd;background:#eff6ff;text-align:center;vertical-align:middle;">
              <div dir="auto" style="font-size:${cellFontSize};font-weight:800;line-height:1.25;color:#1e3a8a;">${subDisplayName}</div>
              <div dir="auto" style="font-size:${subFontSize};color:#2563eb;font-weight:600;margin-top:3px;">${e.classroom_name}</div>
            </td>`;
          }).join("");
          return `<tr>${dayCell}${cells}</tr>`;
        }).join("");
        return `<div class="schedule-sheet" style="margin-bottom:24px;">
          <div dir="auto" style="padding:10px 16px;background:#0f172a;color:#f8fafc;font-size:20px;font-weight:800;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;">
            <span>${getLocalizedText("ครู")} ${teacher.username}</span>
            <span style="font-size:13px;font-weight:600;opacity:0.8;">${settingTitle}</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-family:inherit;table-layout:fixed;">
            <thead><tr>${dayColHeader}${periodColHeaders}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
      }).join("");
    }

    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const html = `<!DOCTYPE html><html dir="${langDir}" lang="${exportLanguage}"><head><meta charset="UTF-8"><title>${docTitle}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Sans+Arabic:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:'Amiri','Cairo','Noto Naskh Arabic','Noto Sans Arabic','Inter','Sarabun',ui-sans-serif,system-ui,sans-serif;background:#fff;color:#1e293b;padding:20px;font-size:14px;direction:${langDir};text-align:${alignLeftOrRight};}
  h1{font-size:22px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:14px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;${exportLanguage === "ms-jawi" ? "left:12px;" : "right:12px;"}padding:8px 18px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);z-index:100;}
  .font-controls{position:fixed;top:12px;${exportLanguage === "ms-jawi" ? "left:200px;" : "right:200px;"}display:flex;align-items:center;gap:8px;background:#fff;padding:6px 14px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,0.12);border:1px solid #e2e8f0;z-index:100;font-size:13px;font-weight:600;color:#475569;}
  .font-controls label{white-space:nowrap;}
  .font-controls input[type=range]{width:100px;accent-color:#4f46e5;cursor:pointer;}
  .font-controls .font-size-val{min-width:28px;text-align:center;font-weight:700;color:#4f46e5;}
  .font-controls button{padding:4px 10px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:6px;font-size:15px;font-weight:700;cursor:pointer;color:#475569;line-height:1;}
  .font-controls button:hover{background:#eef2ff;border-color:#a5b4fc;color:#4f46e5;}
  /* Keep the table in normal document flow.  This is important when the font
     is enlarged: the browser can then create additional print pages instead
     of clipping the transformed content on one page. */
  #schedule-content table{break-inside:auto;}
  #schedule-content thead{display:table-header-group;}
  #schedule-content tr{break-inside:avoid;break-after:auto;}
  #poster-pages{display:none;}
  @media print{
    @page{margin:6mm;size:A4 landscape;}
    body{padding:0 !important;margin:0 !important;}
    .print-btn,.font-controls,.doc-header-screen{display:none !important;}
    .schedule-sheet{margin-bottom:0 !important;width:100% !important;height:196mm !important;max-height:196mm !important;display:flex;flex-direction:column;justify-content:center;overflow:hidden;break-inside:avoid;page-break-inside:avoid;break-after:page;page-break-after:always;}
    .schedule-sheet:last-child{break-after:auto;page-break-after:auto;}
    body.poster-print > :not(#poster-pages){display:none !important;}
    body.poster-print #poster-pages{display:block;}
    .poster-page{width:1050px;height:700px;position:relative;overflow:hidden;break-after:page;page-break-after:always;}
    .poster-page:last-child{break-after:auto;page-break-after:auto;}
    .poster-label{height:20px;font:600 11px/20px 'Inter','Sarabun',sans-serif;color:#64748b;border-bottom:1px dashed #cbd5e1;}
    .poster-viewport{height:680px;position:relative;overflow:hidden;}
    .poster-canvas{position:absolute;top:0;left:0;transform-origin:top left;}
    #poster-pages *{break-before:auto !important;page-break-before:auto !important;}
  }
</style>
</head><body>
<div class="font-controls">
  <label for="fontSlider">🔤 ${getLocalizedText("ขนาดตัวอักษร:")}</label>
  <button onclick="changeFontSize(-1)">A-</button>
  <input type="range" id="fontSlider" min="60" max="300" value="100" oninput="applyFontSize(this.value)">
  <button onclick="changeFontSize(1)">A+</button>
  <span class="font-size-val" id="fontVal">100%</span>
</div>
<button class="print-btn" onclick="printSchedule()">🖨️ ${getLocalizedText("พิมพ์ / บันทึก PDF")}</button>
<h1 class="doc-header-screen" dir="auto">${docTitle}</h1>
<div class="meta doc-header-screen" dir="auto">${getLocalizedText("ออกรายงาน ณ")} ${dateStr}</div>
<div id="schedule-content">
${body}
</div>
<div id="poster-pages"></div>
<script>
function applyFontSize(val) {
  var content = document.getElementById('schedule-content');
  content.style.zoom = val + '%';
  document.getElementById('fontVal').textContent = val + '%';
  document.getElementById('fontSlider').value = val;
}
function changeFontSize(dir) {
  var slider = document.getElementById('fontSlider');
  var newVal = Math.min(300, Math.max(60, parseInt(slider.value) + dir * 10));
  applyFontSize(newVal);
}
function printSchedule() {
  var source = document.getElementById('schedule-content');
  if (source && source.querySelector('.schedule-sheet')) {
    window.print();
    return;
  }
  var pages = document.getElementById('poster-pages');
  var tileWidth = 1050;
  var tileHeight = 680;
  var scale = Number(document.getElementById('fontSlider').value) / 100;
  function getBreaks(section, selector, dimension, limit, base) {
    var edges = [0, Math.ceil(dimension)];
    section.querySelectorAll(selector).forEach(function (element) {
      var elementRect = element.getBoundingClientRect();
      edges.push(Math.round((selector === 'tr' ? elementRect.bottom : elementRect.right) - base));
    });
    edges = Array.from(new Set(edges)).filter(function (edge) { return edge >= 0 && edge <= Math.ceil(dimension); }).sort(function (a, b) { return a - b; });
    var breaks = [0];
    while (breaks[breaks.length - 1] < dimension) {
      var start = breaks[breaks.length - 1];
      var allowed = edges.filter(function (edge) { return edge > start + 1 && edge <= start + limit; });
      var next = allowed.length ? allowed[allowed.length - 1] : Math.min(Math.ceil(dimension), start + limit);
      if (next <= start) next = Math.ceil(dimension);
      breaks.push(next);
    }
    return breaks;
  }
  pages.innerHTML = '';

  Array.from(source.children).forEach(function (section, sectionIndex) {
    var rect = section.getBoundingClientRect();
    var xBreaks = getBreaks(section, 'th, td', rect.width, tileWidth, rect.left);
    var yBreaks = getBreaks(section, 'tr', rect.height, tileHeight, rect.top);
    var columns = xBreaks.length - 1;
    var rows = yBreaks.length - 1;

    for (var row = 0; row < rows; row++) {
      for (var column = 0; column < columns; column++) {
        var page = document.createElement('section');
        page.className = 'poster-page';
        var label = document.createElement('div');
        label.className = 'poster-label';
        label.textContent = 'ตารางชุด ' + (sectionIndex + 1) + ' · แถว ' + (row + 1) + '/' + rows + ' · คอลัมน์ ' + (column + 1) + '/' + columns;
        var viewport = document.createElement('div');
        viewport.className = 'poster-viewport';
        viewport.style.height = (yBreaks[row + 1] - yBreaks[row]) + 'px';
        var canvas = section.cloneNode(true);
        canvas.className = 'poster-canvas';
        canvas.style.zoom = '100%';
        canvas.style.width = '1050px';
        canvas.style.transform = 'scale(' + scale + ') translate(' + (-xBreaks[column] / scale) + 'px,' + (-yBreaks[row] / scale) + 'px)';
        viewport.appendChild(canvas);
        page.appendChild(label);
        page.appendChild(viewport);
        pages.appendChild(page);
      }
    }
  });

  document.body.classList.add('poster-print');
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { window.print(); });
  });
}
window.addEventListener('afterprint', function () {
  document.body.classList.remove('poster-print');
  document.getElementById('poster-pages').innerHTML = '';
});
</script>
</body></html>`;

    const win = window.open("", "_blank");
    if (win) { win.document.write(html); win.document.close(); }
  };

  const handleExportStudents = () => {
    let body = "";
    let docTitle = "";

    const getLocalizedText = (key: string) => {
      const dict: Record<string, { th: string; rumi: string; jawi: string }> = {
        "รายชื่อนักเรียน": { th: "รายชื่อนักเรียน", rumi: "Senarai Pelajar", jawi: "سنراي ڤلاجر" },
        "ชั้นเรียน": { th: "ชั้นเรียน", rumi: "Kelas", jawi: "کلس" },
        "เลขที่": { th: "เลขที่", rumi: "No.", jawi: "نو." },
        "รหัสนักเรียน": { th: "รหัสนักเรียน", rumi: "ID Pelajar", jawi: "آیدي ڤلاجر" },
        "ชื่อ-สกุล": { th: "ชื่อ-สกุล", rumi: "Nama Lengkap", jawi: "نام لڠکاڤ" },
        "เพศ": { th: "เพศ", rumi: "Jantina", jawi: "جنتينا" },
        "ชาย": { th: "ชาย", rumi: "Lelaki", jawi: "للاکي" },
        "หญิง": { th: "หญิง", rumi: "Perempuan", jawi: "ڤرمڤوان" },
        "ทั้งหมด": { th: "ทั้งหมด", rumi: "Jumlah", jawi: "جمله" },
        "คน": { th: "คน", rumi: "orang", jawi: "اورڠ" },
        "ยังไม่ระบุชั้นเรียน": { th: "ยังไม่ระบุชั้นเรียน", rumi: "Belum Ditentukan", jawi: "بيلوم ديتنتوكن" },
        "ออกรายงาน ณ": { th: "ออกรายงาน ณ", rumi: "Laporan pada", jawi: "لاڤورن ڤد" },
        "พิมพ์ / บันทึก PDF": { th: "พิมพ์ / บันทึก PDF", rumi: "Cetak / Simpan PDF", jawi: "چيتق / سيمڤن PDF" },
        "ขนาดตัวอักษร:": { th: "ขนาดตัวอักษร:", rumi: "Saiz Fon:", jawi: "ساءيز فون:" }
      };
      if (exportLanguage === "ms-rumi") return dict[key]?.rumi || key;
      if (exportLanguage === "ms-jawi") return dict[key]?.jawi || key;
      return dict[key]?.th || key;
    };

    // Group students by classroom
    const studentsByClassroom = new Map<string, typeof filteredStudents>();
    filteredStudents.forEach(s => {
      const classroomId = s.classroom_id || "unassigned";
      if (!studentsByClassroom.has(classroomId)) {
        studentsByClassroom.set(classroomId, []);
      }
      studentsByClassroom.get(classroomId)!.push(s);
    });

    // Build tables for each classroom
    const sortedClassrooms = Array.from(studentsByClassroom.entries())
      .sort((a, b) => {
        if (a[0] === "unassigned") return 1;
        if (b[0] === "unassigned") return -1;
        const aName = classrooms.find(c => c.id === a[0])?.name || a[0];
        const bName = classrooms.find(c => c.id === b[0])?.name || b[0];
        const aStartsWithLetter = /^[a-zA-Zก-๙]/.test(aName);
        const bStartsWithLetter = /^[a-zA-Zก-๙]/.test(bName);
        const aStartsWithDigit = /^[0-9]/.test(aName);
        const bStartsWithDigit = /^[0-9]/.test(bName);
        if (aStartsWithLetter && bStartsWithDigit) return -1;
        if (aStartsWithDigit && bStartsWithLetter) return 1;
        return aName.localeCompare(bName, 'th');
      });

    const thStyle = "padding:8px 12px;background:#0f172a;color:#f8fafc;font-size:14px;font-weight:700;text-align:center;border:1px solid #334155;";
    const tdStyle = "padding:8px 12px;border:1px solid #e2e8f0;text-align:center;";
    const tdLabelStyle = "padding:8px 12px;border:1px solid #e2e8f0;text-align:left;background:#f8fafc;font-weight:600;";

    body = sortedClassrooms.map((entry, idx) => {
      const [classroomId, students] = entry;
      const classroomName = classroomId === "unassigned"
        ? `-- ${getLocalizedText("ยังไม่ระบุชั้นเรียน")} --`
        : classrooms.find(c => c.id === classroomId)?.name || classroomId;

      const rows = students
        .sort((a, b) => (a.student_number || 0) - (b.student_number || 0))
        .map((s, i) => `
          <tr>
            <td style="${tdStyle}">${(s.student_number || i + 1)}</td>
            <td style="${tdStyle}">${s.student_id}</td>
            <td style="${tdLabelStyle}">${s.name}</td>
            <td style="${tdStyle}">${s.gender === "male" ? getLocalizedText("ชาย") : s.gender === "female" ? getLocalizedText("หญิง") : "-"}</td>
          </tr>
        `).join("");

      const pb = idx > 0 ? "page-break-before:always;" : "";
      return `<div style="margin-bottom:24px;break-inside:avoid;${pb}">
        <div dir="auto" style="padding:8px 14px;background:#0f172a;color:#f8fafc;font-size:16px;font-weight:800;border-radius:6px 6px 0 0;">${getLocalizedText("ชั้นเรียน")} ${classroomName}</div>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="${thStyle}min-width:60px;">${getLocalizedText("เลขที่")}</th>
              <th style="${thStyle}min-width:100px;">${getLocalizedText("รหัสนักเรียน")}</th>
              <th style="${thStyle}">${getLocalizedText("ชื่อ-สกุล")}</th>
              <th style="${thStyle}min-width:75px;">${getLocalizedText("เพศ")}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="padding:8px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-top:none;text-align:right;font-size:14px;font-weight:600;color:#0f172a;">
          ${getLocalizedText("ทั้งหมด")}: <span style="color:#4f46e5;">${students.length}</span> ${getLocalizedText("คน")}
        </div>
      </div>`;
    }).join("");

    docTitle = `${getLocalizedText("รายชื่อนักเรียน")}`;
    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const html = `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>${docTitle}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&family=Sarabun:wght@300;400;600;700;800&family=Noto+Sans+Arabic:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  body{font-family:'Amiri','Cairo','Noto Naskh Arabic','Noto Sans Arabic','Inter','Sarabun',ui-sans-serif,system-ui,sans-serif;background:#fff;color:#1e293b;padding:20px;font-size:14px;}
  h1{font-size:22px;font-weight:800;margin-bottom:4px;}
  .meta{font-size:14px;color:#64748b;margin-bottom:16px;}
  .print-btn{position:fixed;top:12px;right:12px;padding:8px 18px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.15);z-index:100;}
  .font-controls{position:fixed;top:12px;right:200px;display:flex;align-items:center;gap:8px;background:#fff;padding:6px 14px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,0.12);border:1px solid #e2e8f0;z-index:100;font-size:13px;font-weight:600;color:#475569;}
  .font-controls label{white-space:nowrap;}
  .font-controls input[type=range]{width:100px;accent-color:#4f46e5;cursor:pointer;}
  .font-controls .font-size-val{min-width:28px;text-align:center;font-weight:700;color:#4f46e5;}
  .font-controls button{padding:4px 10px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:6px;font-size:15px;font-weight:700;cursor:pointer;color:#475569;line-height:1;}
  .font-controls button:hover{background:#eef2ff;border-color:#a5b4fc;color:#4f46e5;}
  @media print{.print-btn,.font-controls{display:none;} @page{margin:1cm;size:A4 portrait;}}
</style>
</head><body>
<div class="font-controls">
  <label for="fontSlider">🔤 ${getLocalizedText("ขนาดตัวอักษร:")}</label>
  <button onclick="changeFontSize(-1)">A-</button>
  <input type="range" id="fontSlider" min="60" max="160" value="100" oninput="applyFontSize(this.value)">
  <button onclick="changeFontSize(1)">A+</button>
  <span class="font-size-val" id="fontVal">100%</span>
</div>
<button class="print-btn" onclick="window.print()">🖨️ ${getLocalizedText("พิมพ์ / บันทึก PDF")}</button>
<h1 dir="auto">${docTitle}</h1>
<div class="meta" dir="auto">${getLocalizedText("ออกรายงาน ณ")} ${dateStr}</div>
<div id="students-content">
${body}
</div>
<script>
function applyFontSize(val) {
  var content = document.getElementById('students-content');
  content.style.transform = 'scale(' + (val / 100) + ')';
  content.style.transformOrigin = 'top left';
  content.style.width = (10000 / val) + '%';
  document.getElementById('fontVal').textContent = val + '%';
  document.getElementById('fontSlider').value = val;
}
function changeFontSize(dir) {
  var slider = document.getElementById('fontSlider');
  var newVal = Math.min(160, Math.max(60, parseInt(slider.value) + dir * 10));
  applyFontSize(newVal);
}
</script>
</body></html>`;

    const win = window.open("", "_blank");
    if (win) { win.document.write(html); win.document.close(); }
  };

  const handleExportStudentsExcel = () => {
    const studentsByClassroom = new Map<string, typeof filteredStudents>();
    filteredStudents.forEach(s => {
      const classroomId = s.classroom_id || "unassigned";
      if (!studentsByClassroom.has(classroomId)) studentsByClassroom.set(classroomId, []);
      studentsByClassroom.get(classroomId)!.push(s);
    });

    const sortedClassrooms = Array.from(studentsByClassroom.entries()).sort((a, b) => {
      if (a[0] === "unassigned") return 1;
      if (b[0] === "unassigned") return -1;
      const aName = classrooms.find(c => c.id === a[0])?.name || a[0];
      const bName = classrooms.find(c => c.id === b[0])?.name || b[0];
      return aName.localeCompare(bName, "th");
    });

    const wb = XLSX.utils.book_new();
    const usedSheetNames = new Set<string>();
    sortedClassrooms.forEach(([classroomId, studentsInClassroom]) => {
      const classroomName = classroomId === "unassigned"
        ? "ยังไม่ระบุชั้นเรียน"
        : classrooms.find(c => c.id === classroomId)?.name || classroomId;

      const rows = studentsInClassroom
        .slice()
        .sort((a, b) => (a.student_number || 0) - (b.student_number || 0))
        .map((s, i) => ({
          "เลขที่": s.student_number || i + 1,
          "รหัสนักเรียน": s.student_id,
          "ชื่อ-สกุล": s.name,
          "เพศ": s.gender === "male" ? "ชาย" : s.gender === "female" ? "หญิง" : "-",
          "ชั้นเรียน": classroomName,
        }));

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 8 }, { wch: 16 }, { wch: 32 }, { wch: 10 }, { wch: 16 }];

      const baseSheetName = classroomName.replace(/[\\/*?:[\]]/g, "").slice(0, 31) || "ชั้นเรียน";
      let uniqueName = baseSheetName;
      let suffix = 1;
      while (usedSheetNames.has(uniqueName)) {
        uniqueName = `${baseSheetName.slice(0, 28)}(${suffix++})`;
      }
      usedSheetNames.add(uniqueName);
      XLSX.utils.book_append_sheet(wb, ws, uniqueName);
    });

    XLSX.writeFile(wb, `รายชื่อนักเรียน_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleOpenExportScoreModal = (
    classroomId?: string,
    studentId?: string,
    mode: "classroom" | "individual" = "classroom",
    type: "term" | "yearly" = "term"
  ) => {
    const settingId = selectedSettingId || selectedSubjectSettingId || gradeStatusSettingId || (settingsList[0]?.id ?? null);
    setExportSettingId(settingId);
    setExportClassroomId(classroomId || classrooms[0]?.id || "");
    setExportStudentId(studentId || "all");
    setExportMode(mode);
    setExportType(type);
    setIncludeActivitySubjects(false);
    setActiveTab("export-grades");
  };

  const moveExportSubjectUp = (index: number) => {
    if (index <= 0) return;
    setExportSubjectList(prev => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index - 1];
      copy[index - 1] = temp;
      return copy;
    });
  };

  const moveExportSubjectDown = (index: number) => {
    setExportSubjectList(prev => {
      if (index >= prev.length - 1) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index + 1];
      copy[index + 1] = temp;
      return copy;
    });
  };

  const handleExecuteClassroomScoreExport = async () => {
    if (!exportSettingId || !exportClassroomId || !token) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกปีการศึกษาและชั้นเรียน", "warning");
      return;
    }

    const setting = settingsList.find(s => String(s.id) === String(exportSettingId));
    const classroom = exportClassrooms.find(c => c.id === exportClassroomId);
    if (!setting || !classroom) {
      Swal.fire("ข้อผิดพลาด", "ไม่พบข้อมูลชั้นเรียนหรือปีการศึกษา", "error");
      return;
    }

    // ครูประจำชั้น (1 ชั้นมีได้หลายคน) มากับข้อมูลชั้นเรียนจาก /api/classrooms แล้ว
    const homeroomTeacherNames = classroom.homeroom_teacher_names?.length
      ? classroom.homeroom_teacher_names.join(", ")
      : "........................................................";

    const academicHeadSigImg = setting.academic_head_signature_key
      ? `<img src="/api/signatures/proxy?type=academic_head&id=${setting.id}" style="max-height:44px;max-width:130px;object-fit:contain;" onerror="this.style.visibility='hidden'" />`
      : "";

    const homeroomTeacherSigImg = (classroom.homeroom_teacher_ids && classroom.homeroom_teacher_ids.length === 1)
      ? `<img src="/api/signatures/proxy?type=teacher&id=${classroom.homeroom_teacher_ids[0]}&settingId=${setting.id}" style="max-height:44px;max-width:130px;object-fit:contain;" onerror="this.style.visibility='hidden'" />`
      : "";

    const selectedSubjects = exportSubjectList.filter(s => exportSelectedSubjectIds.includes(s.id));
    if (selectedSubjects.length === 0) {
      Swal.fire("ข้อผิดพลาด", "กรุณาเลือกวิชาเรียนอย่างน้อย 1 วิชาที่ต้องการส่งออก", "warning");
      return;
    }

    const classStudents = exportStudents.filter(s => s.classroom_id === exportClassroomId)
      .sort((a, b) => (a.student_number || 999) - (b.student_number || 999));

    if (classStudents.length === 0) {
      Swal.fire("ข้อผิดพลาด", "ไม่มีนักเรียนในชั้นเรียนนี้", "warning");
      return;
    }

    let allGrades: { student_id: string; subject: string; midterm_score: number | null; final_score: number | null; term?: string }[] = [];
    const gradeMap = new Map<string, Map<string, { midterm: number | null; final: number | null }>>();
    const combinedSubjectMap = new Map<string, DBSubject>();
    let term1Key = "";
    let term2Key = "";
    let term1Setting: any = null;
    let term2Setting: any = null;
    let allYearSubjectsList: DBSubject[] = [];
    const schoolParam = getSchoolParam();

    if (exportType === "yearly") {
      const yearSettings = settingsList.filter(s => s.academic_year === setting.academic_year);
      const termKeys = yearSettings.map(s => `${s.term}/${s.academic_year}`);

      // Fetch grades for both terms
      const gradesPromises = termKeys.map(tk =>
        fetch(`/api/grades?term=${encodeURIComponent(tk)}${schoolParam}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(res => res.ok ? res.json() : [])
      );
      const gradesResults = await Promise.all(gradesPromises);
      gradesResults.forEach((arr: any[], idx) => {
        const tk = termKeys[idx];
        arr.forEach(g => {
          if (!g.term) g.term = tk;
        });
      });
      allGrades = gradesResults.flat();

      term1Setting = yearSettings.find(s => String(s.term) === "1");
      term2Setting = yearSettings.find(s => String(s.term) === "2");
      term1Key = term1Setting ? `${term1Setting.term}/${term1Setting.academic_year}` : termKeys[0];
      term2Key = term2Setting ? `${term2Setting.term}/${term2Setting.academic_year}` : termKeys[1];

      // Aggregate grades (sum midterm & final scores for the same student and subject)
      allGrades.forEach(g => {
        const studentId = g.student_id;
        const subKey = g.subject?.trim().toLowerCase();
        if (!gradeMap.has(studentId)) gradeMap.set(studentId, new Map());
        const sMap = gradeMap.get(studentId)!;

        if (!sMap.has(subKey)) {
          sMap.set(subKey, { midterm: null, final: null });
        }
        const existing = sMap.get(subKey)!;
        if (g.midterm_score !== null) {
          existing.midterm = (existing.midterm ?? 0) + Number(g.midterm_score);
        }
        if (g.final_score !== null) {
          existing.final = (existing.final ?? 0) + Number(g.final_score);
        }
      });

      // Fetch subjects for both terms to calculate combined max scores
      const subjectsPromises = yearSettings.map(s =>
        fetch(`/api/subjects?settingId=${s.id}${schoolParam}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(res => res.ok ? res.json() : [])
      );
      const subjectsResults = await Promise.all(subjectsPromises);
      const allYearSubjects = subjectsResults.flat();
      allYearSubjectsList = allYearSubjects;

      selectedSubjects.forEach(sub => {
        const subKey = sub.name?.trim().toLowerCase();
        const sameSubjects = allYearSubjects.filter(s => s.name?.trim().toLowerCase() === subKey);
        const totalMidMax = sameSubjects.reduce((sum, s) => {
          if (sub.subject_type === "activity") return sum + (Number(s.midterm_max_score) || 0);
          return sum + (Number(s.midterm_max_score) || Number(setting.midterm_max_score) || 50);
        }, 0);
        const totalFinMax = sameSubjects.reduce((sum, s) => {
          if (sub.subject_type === "activity") return sum + (Number(s.final_max_score) || 0);
          return sum + (Number(s.final_max_score) || Number(setting.final_max_score) || 50);
        }, 0);
        combinedSubjectMap.set(sub.id, {
          ...sub,
          midterm_max_score: totalMidMax,
          final_max_score: totalFinMax,
        });
      });

    } else {
      const termKey = `${setting.term}/${setting.academic_year}`;
      const gradesRes = await fetch(`/api/grades?term=${encodeURIComponent(termKey)}${schoolParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      allGrades = gradesRes.ok ? await gradesRes.json() : [];

      allGrades.forEach(g => {
        if (!gradeMap.has(g.student_id)) gradeMap.set(g.student_id, new Map());
        const sMap = gradeMap.get(g.student_id)!;
        sMap.set(g.subject?.trim().toLowerCase(), { midterm: g.midterm_score, final: g.final_score });
      });
    }

    // การประเมินคุณลักษณะอันพึงประสงค์ / อ่าน คิดวิเคราะห์ เขียน — ย้ายมาแสดงเฉพาะรายงานเฉลี่ยทั้งปีการศึกษา
    const showEvaluations = exportType === "yearly" && exportMode === "individual";
    const evalMap = new Map<string, Map<string, number>>();
    let currentEvalTopics: EvaluationTopic[] = evalTopics;

    if (showEvaluations) {
      // ดึงหัวข้อคุณลักษณะอันพึงประสงค์ที่แอดมินกำหนดโดยตรงจาก API เพื่อให้ได้ข้อมูลล่าสุดเสมอ
      try {
        const schoolParam = getSchoolParam("?");
        const topicsRes = await fetch(`/api/evaluations/topics${schoolParam}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (topicsRes.ok) {
          currentEvalTopics = await topicsRes.json();
          setEvalTopics(currentEvalTopics);
        }
      } catch (err) {
        console.error("Failed to load admin eval topics:", err);
      }

      const term2Setting = settingsList.find(s => s.academic_year === setting.academic_year && String(s.term) === "2") || setting;
      const evalRes = await fetch(`/api/evaluations/summary?settingId=${term2Setting.id}&classroomId=${exportClassroomId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const evalRows: { student_id: string; category: string; topic_key: string; rating: number }[] = evalRes.ok ? await evalRes.json() : [];
      evalRows.forEach(r => {
        if (!evalMap.has(r.student_id)) evalMap.set(r.student_id, new Map());
        evalMap.get(r.student_id)!.set(`${r.category}:${r.topic_key}`, r.rating);
      });
    }
    const activeEvalTopics = (currentEvalTopics || []).filter(tp => tp.is_active !== false).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    const t = (k: string) => getScoreExportText(k, exportLanguage);
    const langDir = exportLanguage === "ms-jawi" ? "rtl" : "ltr";

    const buildEvalSectionHTML = (studentId: string) => {
      if (!showEvaluations) return "";
      const sMap = evalMap.get(studentId);
      const ratingCellHTML = (rating: number | undefined) => {
        if (rating === undefined) return `<span style="color:#94a3b8;">—</span>`;
        return `<b>${getRatingLabel(rating, exportLanguage)}</b>`;
      };
      const characterRowsHTML = activeEvalTopics.map(tp => `
        <tr>
          <td style="padding:8px 12px;border:1px solid #cbd5e1;font-size:12px;text-align:${alignLeftOrRight};">${getTopicNameLabel(tp, exportLanguage)}</td>
          <td style="padding:8px;text-align:center;border:1px solid #cbd5e1;font-size:12px;">${ratingCellHTML(sMap?.get(`character:${tp.id}`))}</td>
        </tr>
      `).join("");
      const rwtRowsHTML = RWT_TOPICS.map(rt => `
        <tr>
          <td style="padding:8px 12px;border:1px solid #cbd5e1;font-size:12px;text-align:${alignLeftOrRight};">${getRwtTopicCombinedLabel(rt.key)}</td>
          <td style="padding:8px;text-align:center;border:1px solid #cbd5e1;font-size:12px;">${ratingCellHTML(sMap?.get(`rwt:${rt.key}`))}</td>
        </tr>
      `).join("");
      return `
        <div class="eval-section" style="display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin-bottom:20px;">
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">${t("คุณลักษณะอันพึงประสงค์")}</div>
            <table style="width:100%;border-collapse:collapse;">
              <thead><tr style="background:#f1f5f9;">
                <th style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;text-align:${alignLeftOrRight};">${t("หัวข้อ")}</th>
                <th style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;width:90px;">${t("ผลการประเมิน")}</th>
              </tr></thead>
              <tbody>${characterRowsHTML || `<tr><td colspan="2" style="padding:8px;text-align:center;border:1px solid #cbd5e1;font-size:11px;color:#94a3b8;">—</td></tr>`}</tbody>
            </table>
          </div>
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">${t("การอ่าน คิดวิเคราะห์ และเขียน")}</div>
            <table style="width:100%;border-collapse:collapse;">
              <thead><tr style="background:#f1f5f9;">
                <th style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;text-align:${alignLeftOrRight};">${t("หัวข้อ")}</th>
                <th style="padding:6px 8px;border:1px solid #cbd5e1;font-size:11px;width:90px;">${t("ผลการประเมิน")}</th>
              </tr></thead>
              <tbody>${rwtRowsHTML}</tbody>
            </table>
          </div>
        </div>
      `;
    };

    const evaluateActivitySubject = (
      sub: DBSubject,
      studentId: string,
      t1Score: number | null,
      t2Score: number | null,
      fallbackScore: number | null
    ): { passed: boolean; hasScore: boolean } => {
      const subKey = sub.name?.trim().toLowerCase();
      const matchSub = (g: any) => {
        const gSub = g.subject?.trim().toLowerCase();
        return gSub === subKey;
      };

      // ตรวจสอบว่าในฐานข้อมูลมีการบันทึกคะแนนของวิชานี้สำหรับนักเรียนในห้องนี้หรือไม่
      const hasAnyScoreInDB = allGrades.some(g =>
        matchSub(g) && (g.midterm_score !== null || g.final_score !== null)
      );

      const sameSubjects = allYearSubjectsList.filter(s => {
        const sName = s.name?.trim().toLowerCase();
        return sName === subKey;
      });

      const t1Sub = sameSubjects.find(s => term1Setting && s.setting_id === term1Setting.id) || sameSubjects[0];
      const t2Sub = sameSubjects.find(s => term2Setting && s.setting_id === term2Setting.id) || sameSubjects[1] || sameSubjects[0];

      const t1Max = t1Sub
        ? ((Number(t1Sub.midterm_max_score) || 0) + (Number(t1Sub.final_max_score) || 0))
        : ((Number(sub.midterm_max_score) || 0) + (Number(sub.final_max_score) || 0));
      const t2Max = t2Sub
        ? ((Number(t2Sub.midterm_max_score) || 0) + (Number(t2Sub.final_max_score) || 0))
        : ((Number(sub.midterm_max_score) || 0) + (Number(sub.final_max_score) || 0));

      const hasScoreConfig = (t1Max > 0 || t2Max > 0 || (((Number(sub.midterm_max_score) || 0) + (Number(sub.final_max_score) || 0)) > 0)) && hasAnyScoreInDB;

      // รายวิชาที่ ไม่มีการเก็บคะแนน (ไม่มีการตั้งคะแนนหรือไม่มีการบันทึกคะแนนในฐานข้อมูลเลย) -> default ผ่านไปเลย
      if (!hasScoreConfig) {
        return { passed: true, hasScore: false };
      }

      // รายวิชากิจกรรมที่มีการเก็บคะแนน -> ให้ขึ้นสถานะตามคะแนนในฐานข้อมูล (คำนวณแบบรวม 2 เทอมเสมอตามที่กำหนด)
      if (exportType === "yearly") {
        const combinedMax = (t1Max > 0 ? t1Max : 50) + (t2Max > 0 ? t2Max : 50);
        const totalYearScore = (t1Score ?? 0) + (t2Score ?? 0);
        const hasAnyTermScore = t1Score !== null || t2Score !== null;
        if (hasAnyTermScore) {
          return { passed: combinedMax > 0 ? (totalYearScore / combinedMax) >= 0.5 : true, hasScore: true };
        } else {
          // นักเรียนคนนี้ยังไม่มีคะแนนบันทึกเลย -> default ผ่าน
          return { passed: true, hasScore: false };
        }
      } else {
        // ภาคเรียนเดียว
        if (fallbackScore !== null) {
          const maxS = (Number(sub.midterm_max_score) || 0) + (Number(sub.final_max_score) || 0);
          const effectiveMax = maxS > 0 ? maxS : 50;
          return { passed: (fallbackScore / effectiveMax) >= 0.5, hasScore: true };
        } else {
          return { passed: true, hasScore: false };
        }
      }
    };

    const allStudentRows = exportStudents.map(st => {
      const sMap = gradeMap.get(st.student_id) || new Map();
      let totalMainScore = 0;
      let maxPossibleMain = 0;
      let totalGpaPoints = 0;
      let totalCredits = 0;

      let term1Sum = 0;
      let term1MaxSum = 0;
      let hasT1 = false;

      let term2Sum = 0;
      let term2MaxSum = 0;
      let hasT2 = false;

      const subjectScores: Record<string, {
        total: number | null;
        midterm: number | null;
        final: number | null;
        term1Score: number | null;
        term2Score: number | null;
        maxScore: number;
        gradeStr: string;
        isActivity: boolean;
        passed?: boolean;
      }> = {};

      selectedSubjects.forEach(sub => {
        const subKey = sub.name?.trim().toLowerCase();
        const scoreData = sMap.get(subKey);
        const maxSubObj = exportType === "yearly" && combinedSubjectMap.has(sub.id)
          ? combinedSubjectMap.get(sub.id)!
          : sub;

        const mMax = Number(maxSubObj.midterm_max_score) || 50;
        const fMax = Number(maxSubObj.final_max_score) || 50;
        const subMax = mMax + fMax;
        const credits = Number(sub.credit_hours) || 1;

        let term1Score: number | null = null;
        let term2Score: number | null = null;
        if (exportType === "yearly") {
          const matchSub = (g: any) => {
            const gSub = g.subject?.trim().toLowerCase();
            return gSub === subKey;
          };
          const gT1 = allGrades.find(g => g.student_id === st.student_id && g.term === term1Key && matchSub(g));
          const gT2 = allGrades.find(g => g.student_id === st.student_id && g.term === term2Key && matchSub(g));
          term1Score = (gT1 && (gT1.midterm_score !== null || gT1.final_score !== null))
            ? (Number(gT1.midterm_score) || 0) + (Number(gT1.final_score) || 0)
            : null;
          term2Score = (gT2 && (gT2.midterm_score !== null || gT2.final_score !== null))
            ? (Number(gT2.midterm_score) || 0) + (Number(gT2.final_score) || 0)
            : null;
        }

        const sameSubs = allYearSubjectsList.filter(s => {
          const sName = s.name?.trim().toLowerCase();
          return sName === subKey;
        });
        const t1SubObj = sameSubs.find(s => term1Setting && s.setting_id === term1Setting.id) || sameSubs[0];
        const t2SubObj = sameSubs.find(s => term2Setting && s.setting_id === term2Setting.id) || sameSubs[1] || sameSubs[0];

        const t1SubMaxVal = t1SubObj
          ? (Number(t1SubObj.midterm_max_score) || Number(term1Setting?.midterm_max_score) || 50) + (Number(t1SubObj.final_max_score) || Number(term1Setting?.final_max_score) || 50)
          : (Number(sub.midterm_max_score) || 50) + (Number(sub.final_max_score) || 50);
        const t2SubMaxVal = t2SubObj
          ? (Number(t2SubObj.midterm_max_score) || Number(term2Setting?.midterm_max_score) || 50) + (Number(t2SubObj.final_max_score) || Number(term2Setting?.final_max_score) || 50)
          : (Number(sub.midterm_max_score) || 50) + (Number(sub.final_max_score) || 50);

        if (sub.subject_type !== "activity" || exportSumActivityScores) {
          if (term1Score !== null) {
            term1Sum += term1Score;
            term1MaxSum += t1SubMaxVal;
            hasT1 = true;
          }
          if (term2Score !== null) {
            term2Sum += term2Score;
            term2MaxSum += t2SubMaxVal;
            hasT2 = true;
          }
        }

        if (scoreData && (scoreData.midterm !== null || scoreData.final !== null)) {
          const mid = scoreData.midterm ?? 0;
          const fin = scoreData.final ?? 0;
          const total = mid + fin;

          if (sub.subject_type === "activity") {
            const actEval = evaluateActivitySubject(
              sub,
              st.student_id,
              term1Score,
              term2Score,
              scoreData && (scoreData.midterm !== null || scoreData.final !== null)
                ? (scoreData.midterm ?? 0) + (scoreData.final ?? 0)
                : null
            );
            const passed = actEval.passed;
            subjectScores[sub.id] = {
              total,
              midterm: scoreData.midterm,
              final: scoreData.final,
              term1Score,
              term2Score,
              maxScore: subMax,
              gradeStr: passed ? t("ผ.") : t("มผ."),
              isActivity: true,
              passed
            };
            if (exportSumActivityScores) {
              totalMainScore += total;
              maxPossibleMain += subMax;
            }
          } else {
            const pct = subMax > 0 ? (total / subMax) * 100 : 0;
            let point = 0;
            let gStr = "0";
            if (pct >= 80) { point = 4.0; gStr = "4.0"; }
            else if (pct >= 75) { point = 3.5; gStr = "3.5"; }
            else if (pct >= 70) { point = 3.0; gStr = "3.0"; }
            else if (pct >= 65) { point = 2.5; gStr = "2.5"; }
            else if (pct >= 60) { point = 2.0; gStr = "2.0"; }
            else if (pct >= 55) { point = 1.5; gStr = "1.5"; }
            else if (pct >= 50) { point = 1.0; gStr = "1.0"; }

            totalMainScore += total;
            maxPossibleMain += subMax;
            totalGpaPoints += point * credits;
            totalCredits += credits;

            subjectScores[sub.id] = {
              total,
              midterm: scoreData.midterm,
              final: scoreData.final,
              term1Score,
              term2Score,
              maxScore: subMax,
              gradeStr: gStr,
              isActivity: false
            };
          }
        } else {
          let actPassed = true;
          if (sub.subject_type === "activity") {
            const actEval = evaluateActivitySubject(sub, st.student_id, term1Score, term2Score, null);
            actPassed = actEval.passed;
          }
          subjectScores[sub.id] = {
            total: null,
            midterm: null,
            final: null,
            term1Score,
            term2Score,
            maxScore: subMax,
            gradeStr: sub.subject_type === "activity" ? (actPassed ? t("ผ.") : t("มผ.")) : "—",
            isActivity: sub.subject_type === "activity",
            passed: actPassed
          };
        }
      });

      const pct = maxPossibleMain > 0 ? (totalMainScore / maxPossibleMain) * 100 : 0;
      const gpa = totalCredits > 0 ? totalGpaPoints / totalCredits : 0;

      const term1Percentage = hasT1 && term1MaxSum > 0 ? Math.round((term1Sum / term1MaxSum) * 10000) / 100 : null;
      const term2Percentage = hasT2 && term2MaxSum > 0 ? Math.round((term2Sum / term2MaxSum) * 10000) / 100 : null;

      const getTaqdirForPct = (p: number | null): string => {
        if (p === null || p === undefined) return "";
        if (p >= 80) return exportLanguage === "ms-jawi" ? "ممتاز" : exportLanguage === "ms-rumi" ? "Mumtaz" : "ดีเยี่ยม (ممتاز)";
        if (p >= 70) return exportLanguage === "ms-jawi" ? "جيد جدا" : exportLanguage === "ms-rumi" ? "Jayyid Jiddan" : "ดีมาก (جيد جدا)";
        if (p >= 60) return exportLanguage === "ms-jawi" ? "جيد" : exportLanguage === "ms-rumi" ? "Jayyid" : "ดี (جيد)";
        if (p >= 50) return exportLanguage === "ms-jawi" ? "مقبول" : exportLanguage === "ms-rumi" ? "Maqbul" : "ผ่าน (مقبول)";
        return exportLanguage === "ms-jawi" ? "ݢاݢل" : exportLanguage === "ms-rumi" ? "Gagal" : "ตก (ݢاݢل)";
      };

      const term1Taqdir = getTaqdirForPct(term1Percentage);
      const term2Taqdir = getTaqdirForPct(term2Percentage);

      return {
        student_id: st.student_id,
        name: st.name,
        student_number: st.student_number,
        classroom_id: st.classroom_id,
        subjectScores,
        totalMainScore,
        maxPossibleMain,
        percentage: Math.round(pct * 100) / 100,
        gpa: Math.round(gpa * 100) / 100,
        rank: 0,
        schoolRank: 0,
        term1Sum: hasT1 ? term1Sum : null,
        term1Percentage,
        term1Taqdir,
        term1Rank: 0,
        term2Sum: hasT2 ? term2Sum : null,
        term2Percentage,
        term2Taqdir,
        term2Rank: 0,
      };
    });

    const sortedForSchoolRank = [...allStudentRows].sort((a, b) => b.percentage - a.percentage || b.totalMainScore - a.totalMainScore);
    let schoolRank = 0;
    let previousSchoolPercentage: number | null = null;
    let sameSchoolPercentageCount = 0;
    sortedForSchoolRank.forEach((r) => {
      if (r.percentage !== previousSchoolPercentage) {
        schoolRank += 1 + sameSchoolPercentageCount;
        sameSchoolPercentageCount = 0;
      } else {
        sameSchoolPercentageCount++;
      }
      r.schoolRank = schoolRank;
      previousSchoolPercentage = r.percentage;
    });

    const studentRows = allStudentRows.filter(st => st.classroom_id === exportClassroomId);
    const sortedForClassroomRank = [...studentRows].sort((a, b) => b.percentage - a.percentage || b.totalMainScore - a.totalMainScore);
    let classroomRank = 0;
    let previousClassroomPercentage: number | null = null;
    let sameClassroomPercentageCount = 0;
    sortedForClassroomRank.forEach((r) => {
      if (r.percentage !== previousClassroomPercentage) {
        classroomRank += 1 + sameClassroomPercentageCount;
        sameClassroomPercentageCount = 0;
      } else {
        sameClassroomPercentageCount++;
      }
      r.rank = classroomRank;
      previousClassroomPercentage = r.percentage;
    });

    // Calculate Term 1 Classroom Rank
    const sortedForT1Rank = [...studentRows]
      .filter(r => r.term1Percentage !== null)
      .sort((a, b) => (b.term1Percentage ?? 0) - (a.term1Percentage ?? 0) || (b.term1Sum ?? 0) - (a.term1Sum ?? 0));
    let t1RankVal = 0;
    let prevT1PctVal: number | null = null;
    let sameT1CountVal = 0;
    sortedForT1Rank.forEach((r) => {
      if (r.term1Percentage !== prevT1PctVal) {
        t1RankVal += 1 + sameT1CountVal;
        sameT1CountVal = 0;
      } else {
        sameT1CountVal++;
      }
      r.term1Rank = t1RankVal;
      prevT1PctVal = r.term1Percentage;
    });

    // Calculate Term 2 Classroom Rank
    const sortedForT2Rank = [...studentRows]
      .filter(r => r.term2Percentage !== null)
      .sort((a, b) => (b.term2Percentage ?? 0) - (a.term2Percentage ?? 0) || (b.term2Sum ?? 0) - (a.term2Sum ?? 0));
    let t2RankVal = 0;
    let prevT2PctVal: number | null = null;
    let sameT2CountVal = 0;
    sortedForT2Rank.forEach((r) => {
      if (r.term2Percentage !== prevT2PctVal) {
        t2RankVal += 1 + sameT2CountVal;
        sameT2CountVal = 0;
      } else {
        sameT2CountVal++;
      }
      r.term2Rank = t2RankVal;
      prevT2PctVal = r.term2Percentage;
    });

    const win = window.open("", "_blank");
    if (!win) return;

    const dateStr = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
    const alignLeftOrRight = exportLanguage === "ms-jawi" ? "right" : "left";

    if (exportMode === "classroom") {
      const subjectsHeaderHTML = selectedSubjects.map(s => `
        <th style="padding:8px 6px;text-align:center;border:1px solid #cbd5e1;background:#f8fafc;font-size:calc(11px * var(--fs));">
          <div dir="auto">${getSubjectDisplayName(s, exportLanguage)}</div>
        </th>
      `).join("");

      const rowsHTML = studentRows.map((st, idx) => {
        const scoresCellsHTML = selectedSubjects.map(s => {
          const sc = st.subjectScores[s.id];
          if (!sc || sc.total === null) {
            return `<td style="padding:6px;text-align:center;border:1px solid #e2e8f0;color:#94a3b8;font-size:calc(11px * var(--fs));">—</td>`;
          }
          if (sc.isActivity) {
            const activityStatus = t(sc.passed ? "ผ่าน" : "ไม่ผ่าน");
            const activityStatusColor = sc.passed ? "#15803d" : "#b91c1c";
            return `<td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(11px * var(--fs));">
              <div style="font-size:calc(14px * var(--fs));font-weight:800;color:#0f172a;line-height:1.2;">${sc.total}</div>
              <div style="font-size:calc(9px * var(--fs));color:${activityStatusColor};font-weight:700;">${activityStatus}</div>
            </td>`;
          }
          return `<td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(11px * var(--fs));">
            <div style="font-size:calc(14px * var(--fs));font-weight:800;color:#0f172a;line-height:1.2;">${sc.total}</div>
            <div style="font-size:calc(9px * var(--fs));color:#94a3b8;">${t("เกรด")} ${sc.gradeStr}</div>
          </td>`;
        }).join("");

        return `
          <tr style="background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(11px * var(--fs));font-weight:bold;">${st.student_number || idx + 1}</td>
            <td style="padding:6px;border:1px solid #e2e8f0;font-size:calc(11px * var(--fs));font-family:monospace;color:#4f46e5;font-weight:bold;text-align:${alignLeftOrRight};">${st.student_id}</td>
            <td style="padding:6px 10px;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:600;text-align:${alignLeftOrRight};">${st.name}</td>
            ${scoresCellsHTML}
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:bold;">${st.totalMainScore}</td>
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:bold;color:#2563eb;">${st.percentage.toFixed(1)}%</td>
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:800;color:#064e3b;">${st.gpa.toFixed(2)}</td>
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:bold;">${st.rank}</td>
            <td style="padding:6px;text-align:center;border:1px solid #e2e8f0;font-size:calc(12px * var(--fs));font-weight:bold;color:#7c3aed;">${st.schoolRank}</td>
          </tr>
        `;
      }).join("");

      // คำนวณคะแนนรวมของแต่ละวิชา
      const subjectTotals: Record<string, number> = {};
      selectedSubjects.forEach(s => {
        subjectTotals[s.id] = 0;
        studentRows.forEach(st => {
          const sc = st.subjectScores[s.id];
          if (sc && sc.total !== null && !sc.isActivity) {
            subjectTotals[s.id] += sc.total;
          }
        });
      });

      const totalRowHTML = `
        <tr style="background:#fef3c7;border-top:2px solid #f59e0b;">
          <td colspan="3" style="padding:8px 10px;text-align:${alignLeftOrRight};border:1px solid #fbbf24;font-size:calc(12px * var(--fs));font-weight:bold;color:#92400e;">${t("คะแนนรวมของแต่ละวิชา")}</td>
          ${selectedSubjects.map(s => {
            if (s.subject_type === "activity") {
              return `<td style="padding:8px;text-align:center;border:1px solid #fbbf24;font-size:calc(11px * var(--fs));color:#78716c;">—</td>`;
            }
            return `<td style="padding:8px;text-align:center;border:1px solid #fbbf24;font-size:calc(12px * var(--fs));font-weight:bold;color:#b45309;">${subjectTotals[s.id]}</td>`;
          }).join("")}
          <td colspan="5" style="padding:8px;text-align:center;border:1px solid #fbbf24;font-size:calc(11px * var(--fs));color:#78716c;">—</td>
        </tr>
      `;

      win.document.write(`
        <!DOCTYPE html>
        <html dir="${langDir}">
        <head>
          <title>${exportType === "yearly" ? `${t("รายงานสรุปผลการเรียนประจำชั้นเรียน")} (${t("เฉลี่ยทั้งปี")})` : t("รายงานสรุปผลการเรียนประจำชั้นเรียน")} - ${t("ชั้น")} ${getClassroomDisplayName(classroom, exportLanguage)}</title>
          <meta charset="utf-8" />
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Cairo:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&family=Sarabun:wght@400;500;600;700;800&family=Inter:wght@400;600;700;800&display=swap');
            body { font-family: 'Amiri', 'Cairo', 'Noto Naskh Arabic', 'Sarabun', 'Inter', sans-serif; margin: 20px; color: #1e293b; background: #fff; direction: ${langDir}; text-align: ${alignLeftOrRight}; }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; }
            .header h1 { margin: 0; font-size: calc(20px * var(--fs)); font-weight: 800; color: #0f172a; }
            .header h2 { margin: 4px 0 0; font-size: calc(15px * var(--fs)); font-weight: 600; color: #475569; }
            .meta { display: flex; justify-content: space-between; font-size: calc(12px * var(--fs)); color: #64748b; margin-bottom: 12px; font-weight: 500; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { background: #f1f5f9; color: #1e293b; font-weight: 700; }
            .signatures { display: flex; justify-content: space-around; margin-top: 30px; padding: 0 40px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 220px; display: flex; flex-direction: column; align-items: center; }
            .sig-slot { height: 46px; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
            .sig-line { width: 180px; border-bottom: 1px dotted #94a3b8; margin: 4px auto 6px; }
            :root { --fs: 1; }
            .toolbar { position: fixed; top: 16px; ${exportLanguage === "ms-jawi" ? "left: 16px;" : "right: 16px;"} display: flex; align-items: center; gap: 8px; z-index: 100; }
            .fs-group { display: flex; align-items: center; gap: 4px; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 4px 6px; box-shadow: 0 4px 12px rgba(15,23,42,0.08); font-size: 12px; font-weight: 600; color: #334155; }
            .fs-btn { min-width: 32px; height: 30px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; border-radius: 7px; font-weight: 800; cursor: pointer; font-size: 13px; }
            .fs-btn:hover { background: #e2e8f0; }
            .fs-btn:disabled { opacity: 0.4; cursor: not-allowed; }
            .fs-val { min-width: 42px; text-align: center; font-variant-numeric: tabular-nums; }
            .print-btn { padding: 10px 20px; background: #4f46e5; color: #fff; border: none; border-radius: 10px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 12px rgba(79,70,229,0.3); font-size: 13px; }
            @media print {
              .toolbar { display: none; }
              body { margin: 0; }
              @page { size: A4 landscape; margin: 10mm; }
            }
          </style>
        </head>
        <body>
          <div class="toolbar">
            <div class="fs-group" role="group" aria-label="${t("ขนาดตัวอักษร")}">
              <span>${t("ขนาดตัวอักษร")}</span>
              <button type="button" class="fs-btn" id="fs-dec" aria-label="${t("ขนาดตัวอักษร")} -">A−</button>
              <span class="fs-val" id="fs-val" aria-live="polite">100%</span>
              <button type="button" class="fs-btn" id="fs-inc" aria-label="${t("ขนาดตัวอักษร")} +">A+</button>
            </div>
            <button type="button" class="print-btn" onclick="window.print()">🖨️ ${t("พิมพ์ / บันทึก PDF")}</button>
          </div>
          <script>
            (function () {
              var KEY = "tdk-export-classroom-fs", MIN = 0.7, MAX = 1.6, STEP = 0.1;
              var scale = 1;
              try { var saved = parseFloat(localStorage.getItem(KEY)); if (saved >= MIN && saved <= MAX) scale = saved; } catch (e) {}
              var dec = document.getElementById("fs-dec"), inc = document.getElementById("fs-inc"), val = document.getElementById("fs-val");
              function apply() {
                document.documentElement.style.setProperty("--fs", String(scale));
                val.textContent = Math.round(scale * 100) + "%";
                dec.disabled = scale <= MIN + 0.001;
                inc.disabled = scale >= MAX - 0.001;
                try { localStorage.setItem(KEY, String(scale)); } catch (e) {}
              }
              dec.onclick = function () { scale = Math.max(MIN, Math.round((scale - STEP) * 10) / 10); apply(); };
              inc.onclick = function () { scale = Math.min(MAX, Math.round((scale + STEP) * 10) / 10); apply(); };
              apply();
            })();
          </script>
          <div class="header">
            <h1>${exportType === "yearly" ? `${t("รายงานสรุปผลการเรียนประจำชั้นเรียน")} (${t("เฉลี่ยทั้งปี")})` : t("รายงานสรุปผลการเรียนประจำชั้นเรียน")}</h1>
            <h2>${exportType === "yearly" ? `${t("ชั้นเรียน")} ${getClassroomDisplayName(classroom, exportLanguage)} — ${t("ปีการศึกษา")} ${setting.academic_year} (${t("เฉลี่ยทั้งปี")})` : `${t("ชั้นเรียน")} ${getClassroomDisplayName(classroom, exportLanguage)} — ${t("ปีการศึกษา")} ${setting.academic_year} ${t("ภาคเรียนที่")} ${setting.term}`}</h2>
          </div>
          <div class="meta">
            <span>${t("จำนวนนักเรียนทั้งหมด:")} <b>${classStudents.length} ${t("คน")}</b> | ${t("จำนวนวิชาที่ส่งออก:")} <b>${selectedSubjects.length} ${t("วิชา")}</b></span>
            <span>${t("วันที่ออกรายงาน:")} ${dateStr}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:40px;font-size:calc(11px * var(--fs));">${t("ลำดับ")}</th>
                <th style="padding:8px;text-align:${alignLeftOrRight};border:1px solid #cbd5e1;width:90px;font-size:calc(11px * var(--fs));">${t("รหัสประจำตัว")}</th>
                <th style="padding:8px;text-align:${alignLeftOrRight};border:1px solid #cbd5e1;font-size:calc(11px * var(--fs));">${t("ชื่อ - นามสกุล")}</th>
                ${subjectsHeaderHTML}
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:70px;font-size:calc(11px * var(--fs));">${t("รวมคะแนน")}</th>
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:65px;font-size:calc(11px * var(--fs));">${t("เฉลี่ย %")}</th>
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:55px;font-size:calc(11px * var(--fs));">${t("GPA")}</th>
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:65px;font-size:calc(11px * var(--fs));">${t("อันดับในห้องเรียน")}</th>
                <th style="padding:8px;text-align:center;border:1px solid #cbd5e1;width:65px;font-size:calc(11px * var(--fs));">${t("อันดับในโรงเรียน")}</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML}
              ${totalRowHTML}
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-slot">${homeroomTeacherSigImg}</div>
              <div class="sig-line"></div>
              <div style="font-size:calc(12px * var(--fs));font-weight:bold;">( ${homeroomTeacherNames} )</div>
              <div style="font-size:calc(11px * var(--fs));color:#64748b;margin-top:2px;">${t("ครูประจำชั้น")}</div>
            </div>
            <div class="sig-box">
              <div class="sig-slot">${academicHeadSigImg}</div>
              <div class="sig-line"></div>
              <div style="font-size:calc(12px * var(--fs));font-weight:bold;">( ${setting.academic_head || "........................................................"} )</div>
              <div style="font-size:calc(11px * var(--fs));color:#64748b;margin-top:2px;">${t("หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ")}</div>
            </div>
          </div>
        </body>
        </html>
      `);
    } else {
      const targetStudents = exportStudentId === "all"
        ? studentRows
        : studentRows.filter(s => s.student_id === exportStudentId);

      if (targetStudents.length === 0) {
        Swal.fire("ข้อผิดพลาด", "ไม่พบนายชื่อนักเรียนที่เลือก", "warning");
        return;
      }

      // ดึงข้อมูลโรงเรียน
      let schoolData: {
        name?: string;
        name_en?: string;
        name_jawi?: string;
        village_thai?: string | null;
        village_rumi?: string | null;
        village_jawi?: string | null;
        logo_url?: string;
        logo_drive_file_id?: string;
      } | null = null;
      const schoolId = (adminUser as { school_id?: string } | null)?.school_id || "main";
      try {
        const schoolRes = await fetch(`/api/public/schools/${encodeURIComponent(schoolId)}`);
        if (schoolRes.ok) {
          schoolData = await schoolRes.json();
        }
      } catch (err) {
        console.error("Failed to fetch school data:", err);
      }

      const schoolName = exportLanguage === "ms-jawi"
        ? (schoolData?.name_jawi || schoolData?.name || "")
        : exportLanguage === "ms-rumi"
          ? (schoolData?.name_en || schoolData?.name || "")
          : (schoolData?.name || "");
      const schoolLogoUrl = schoolData?.logo_drive_file_id
        ? `/api/public/schools/logo/${schoolData.logo_drive_file_id}`
        : schoolData?.logo_url;
      const schoolLogo = schoolLogoUrl
        ? `<img class="logo" src="${schoolLogoUrl.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;")}" alt="" />`
        : "";

      if (exportType === "yearly") {
        // Form Por. 6 (ปอ.6) 2-Page Malay Jawi Yearly Individual Report
        const coreSubjects = selectedSubjects.filter(s => s.subject_type !== "activity");
        const activitySubjects = selectedSubjects.filter(s => s.subject_type === "activity");

        // ดึงรายวิชากิจกรรมทั้งหมดของชั้นเรียนนี้เสมอสำหรับตารางประเมินกิจกรรมหน้า 2 แม้จะปิดการแสดงคะแนนหน้า 1 ก็ตาม
        const matchingClassroomIds = new Set<string>();
        matchingClassroomIds.add(exportClassroomId);
        if (classroom?.name) {
          exportClassrooms.forEach(c => {
            if (c.name === classroom.name) matchingClassroomIds.add(c.id);
          });
        }

        const classActivitySubjects: DBSubject[] = [];
        const seenActNames = new Set<string>();

        allYearSubjectsList.forEach((sub: DBSubject) => {
          if (sub.subject_type !== "activity") return;
          const isAssigned = (sub.classroom_ids || []).some(cid => matchingClassroomIds.has(cid));
          const subNameKey = sub.name?.trim().toLowerCase();
          if (isAssigned && subNameKey && !seenActNames.has(subNameKey)) {
            seenActNames.add(subNameKey);
            classActivitySubjects.push(sub);
          }
        });

        exportSubjects.forEach((sub: DBSubject) => {
          if (sub.subject_type !== "activity") return;
          const isAssigned = (sub.classroom_ids || []).some(cid => matchingClassroomIds.has(cid));
          const subNameKey = sub.name?.trim().toLowerCase();
          if (isAssigned && subNameKey && !seenActNames.has(subNameKey)) {
            seenActNames.add(subNameKey);
            classActivitySubjects.push(sub);
          }
        });

        if (classActivitySubjects.length === 0) {
          allYearSubjectsList.forEach((sub: DBSubject) => {
            if (sub.subject_type !== "activity") return;
            const subNameKey = sub.name?.trim().toLowerCase();
            if (subNameKey && !seenActNames.has(subNameKey)) {
              seenActNames.add(subNameKey);
              classActivitySubjects.push(sub);
            }
          });
        }

                const isRTL = exportLanguage === "ms-jawi";
        const pageLang = isRTL ? "ms-Arab" : exportLanguage;
        const pageDir = isRTL ? "rtl" : "ltr";
        const pageTextAlign = isRTL ? "right" : "left";
        const pageFont = isRTL ? "'Amiri', 'Noto Naskh Arabic', 'Cairo', serif, sans-serif" : "'Sarabun', 'TH Sarabun New', sans-serif";

        const por6Dict: Record<string, { th: string; rumi: string; jawi: string }> = {
          docTitle: {
            th: "ปอ.6",
            rumi: "Bor. 6",
            jawi: "ปอ.6",
          },
          reportTitle: {
            th: "รายงานพัฒนาการคุณภาพผู้เรียนรายบุคคล",
            rumi: "Laporan Perkembangan Kualiti Pelajar Perseorangan",
            jawi: "لافوران حاصيل ڤركمباغن كواليتي ڤلاجر ڤرسأورغن",
          },
          academicYear: {
            th: "ปีการศึกษา",
            rumi: "Tahun Pengajian",
            jawi: "تاهون ڤڠاجين",
          },
          village: {
            th: "หมู่บ้าน/ตำบล",
            rumi: "Kampung",
            jawi: "كمڤوڠ",
          },
          school: {
            th: "โรงเรียน",
            rumi: "Sekolah",
            jawi: "سكوله",
          },
          studentName: {
            th: "ชื่อ - นามสกุล",
            rumi: "Nama Pelajar",
            jawi: "نام ڤلاجر",
          },
          classroom: {
            th: "ชั้น",
            rumi: "Kelas",
            jawi: "كلس",
          },
          deskNumber: {
            th: "เลขที่",
            rumi: "Nombor Meja",
            jawi: "نمبورميجا",
          },
          studyTime: {
            th: "เวลาเรียน",
            rumi: "Masa Belajar",
            jawi: "ماس بلاجر",
          },
          term: {
            th: "ภาคเรียน",
            rumi: "Penggal",
            jawi: "ڤڠݢل",
          },
          totalTime: {
            th: "เวลาเรียนทั้งหมด",
            rumi: "Masa Keseluruhan",
            jawi: "ماس كسلوروهن",
          },
          timeDays: {
            th: "เวลาเรียน (วัน)",
            rumi: "Masa (Hari)",
            jawi: "ماس (هاري)",
          },
          present: {
            th: "มาเรียน",
            rumi: "Hadir",
            jawi: "حاضير",
          },
          absent: {
            th: "ขาด",
            rumi: "Ghaib",
            jawi: "غائب",
          },
          sick: {
            th: "ลา",
            rumi: "Uzur",
            jawi: "عذور",
          },
          holiday: {
            th: "หยุด",
            rumi: "Cuti",
            jawi: "چوتي",
          },
          percent: {
            th: "ร้อยละ",
            rumi: "Peratus",
            jawi: "فراتوس",
          },
          semester1: {
            th: "ภาคเรียนที่ 1",
            rumi: "Penggal 1",
            jawi: "ڤڠݢل 1",
          },
          semester2: {
            th: "ภาคเรียนที่ 2",
            rumi: "Penggal 2",
            jawi: "ڤڠݢل 2",
          },
          generalSum: {
            th: "รวม",
            rumi: "Umum",
            jawi: "عموم",
          },
          academicEvaluation: {
            th: "การประเมินผลการเรียนรู้",
            rumi: "Penilaian Hasil Pengajian",
            jawi: "ڤنيلاين حاصيل ڤڠاجين",
          },
          no: {
            th: "ที่",
            rumi: "Bil.",
            jawi: "بل",
          },
          subject: {
            th: "รายวิชา",
            rumi: "Pelajaran",
            jawi: "ڤلاجران",
          },
          resultDecision: {
            th: "ผลการตัดสิน",
            rumi: "Keputusan",
            jawi: "نتيجـه فموتوسن",
          },
          gradeNormal: {
            th: "เกรด",
            rumi: "Gred",
            jawi: "بياس",
          },
          reExam: {
            th: "แก้ตัว",
            rumi: "Ulang",
            jawi: "اولغ",
          },
          remark: {
            th: "หมายเหตุ",
            rumi: "Catatan",
            jawi: "ملاحظة",
          },
          coreSubjects: {
            th: "วิชาพื้นฐาน",
            rumi: "Pelajaran Asasi",
            jawi: "ڤلاجران اساسي",
          },
          additionalSubjects: {
            th: "วิชากิจกรรม / เพิ่มเติม",
            rumi: "Pelajaran Tambahan",
            jawi: "ڤلاجران تمبهن",
          },
          taqdirLabel: {
            th: "ระดับผลการเรียน",
            rumi: "Taqdir",
            jawi: "تقدير",
          },
          rankingLabel: {
            th: "ลำดับที่",
            rumi: "Kedudukan",
            jawi: "ترتيب",
          },
          homeroomTeacherRole: {
            th: "ครูประจำชั้น",
            rumi: "Guru Kelas",
            jawi: "ݢورو كلس",
          },
          academicHeadRole: {
            th: "หัวหน้าฝ่ายวิชาการ",
            rumi: "Guru Pelajaran",
            jawi: "ݢورو ڤلاجران",
          },
          imamRole: {
            th: "อิหม่ามประจำมัสยิด",
            rumi: "Imam Masjid",
            jawi: "امام مسجد",
          },
          activitySectionTitle: {
            th: "การประเมินกิจกรรมพัฒนาผู้เรียน",
            rumi: "Penilaian Kegiatan Pelajar",
            jawi: "ڤنيلاين ككياتن ڤلاجر",
          },
          activityHeader: {
            th: "กิจกรรม",
            rumi: "Kegiatan",
            jawi: "ككياتن",
          },
          passText: {
            th: "ผ่าน",
            rumi: "Lulus",
            jawi: "لولوس",
          },
          failText: {
            th: "ไม่ผ่าน",
            rumi: "Tidak Lulus",
            jawi: "تيدق لولوس",
          },
          akhlaqSectionTitle: {
            th: "การประเมินคุณลักษณะอันพึงประสงค์",
            rumi: "Penilaian Akhlak Yang Diperolehi",
            jawi: "ڤنيلاين اخلاق يڠدفراوليهي",
          },
          akhlaqHeader: {
            th: "คุณลักษณะที่พึงประสงค์",
            rumi: "Sifat-Sifat Yang Dikehendaki",
            jawi: "صفة ۲ يڠدكهندقي",
          },
          moderate: {
            th: "พอใช้",
            rumi: "Sederhana",
            jawi: "سدرهان",
          },
          good: {
            th: "ดี",
            rumi: "Baik",
            jawi: "بأيك",
          },
          veryGood: {
            th: "ดีมาก",
            rumi: "Bagus",
            jawi: "باݢوس",
          },
          teacherOpinion: {
            th: "ความคิดเห็นของครู",
            rumi: "Pendapat Guru",
            jawi: "ڤنداڤتن ݢورو",
          },
          passingCriteriaTitle: {
            th: "เกณฑ์การผ่าน",
            rumi: "Garis Panduan Lulus",
            jawi: "گاريسن لولوس",
          },
          criteria1: {
            th: "1- ผ่านเกณฑ์การประเมินผลการเรียนรู้ ระดับ 1-4 / ร้อยละ 50",
            rumi: "1- Lulus garis panduan penilaian hasil pembelajaran tahap 1-4 / 50 peratus",
            jawi: "1- لولوس گاريسن ڤنيلاين حاصيل ڤمبلاجران تاهف 1-4 / 50 فراتوس",
          },
          criteria2: {
            th: "2- ผ่านเกณฑ์การประเมินคุณลักษณะอันพึงประสงค์ ระดับ ดีมาก / ดี / พอใช้",
            rumi: "2- Lulus garis panduan penilaian akhlak yang diperolehi tahap Bagus / Baik / Sederhana",
            jawi: "2- لولوس گاريسن ڤنيلاين اخلاق يڠدفراوليهي تاهف باݢوس / بأيك / سدرهان",
          },
          criteria3: {
            th: "3- ผ่านเกณฑ์การประเมินกิจกรรมพัฒนาผู้เรียน ระดับ ผ่าน",
            rumi: "3- Lulus garis panduan penilaian kegiatan pelajar tahap Lulus",
            jawi: "3- لولوس گاريسن ڤنيلاين ككياتن ڤلاجر تاهف لولوس",
          },
          criteriaSidebarTitle: {
            th: "เกณฑ์การประเมิน<br/>ผลการเรียนรู้",
            rumi: "Garis Panduan<br/>Penilaian Hasil Pembelajaran",
            jawi: "گاريسن ڤنيلاين<br/>حاصيل ڤمبلاجران",
          },
          criteriaScale4: {
            th: "<b>(4) 80 - 100%</b><br/><span style=\"font-size:9.5px;\">ดีเยี่ยม (Mumtaz)</span>",
            rumi: "<b>(4) 80 - 100%</b><br/><span style=\"font-size:9.5px;\">Bermaksud Mumtaz</span>",
            jawi: "<b>(4) 80 - 100%</b><br/><span style=\"font-size:9.5px;\">برمقصود ممتاز</span>",
          },
          criteriaScale3: {
            th: "<b>(3.5) 75 - 79%</b><br/><b>(3) 70 - 74%</b><br/><span style=\"font-size:9.5px;\">ดีมาก (Jayyid Jiddan)</span>",
            rumi: "<b>(3.5) 75 - 79%</b><br/><b>(3) 70 - 74%</b><br/><span style=\"font-size:9.5px;\">Bermaksud Jayyid Jiddan</span>",
            jawi: "<b>(3.5) 75 - 79%</b><br/><b>(3) 70 - 74%</b><br/><span style=\"font-size:9.5px;\">برمقصود جيد جدا</span>",
          },
          criteriaScale2: {
            th: "<b>(2.5) 65 - 69%</b><br/><b>(2) 60 - 64%</b><br/><span style=\"font-size:9.5px;\">ดี (Jayyid)</span>",
            rumi: "<b>(2.5) 65 - 69%</b><br/><b>(2) 60 - 64%</b><br/><span style=\"font-size:9.5px;\">Bermaksud Jayyid</span>",
            jawi: "<b>(2.5) 65 - 69%</b><br/><b>(2) 60 - 64%</b><br/><span style=\"font-size:9.5px;\">برمقصود جيد</span>",
          },
          criteriaScale1: {
            th: "<b>(1.5) 55 - 59%</b><br/><b>(1) 50 - 54%</b><br/><span style=\"font-size:9.5px;\">ผ่าน (Maqbul)</span>",
            rumi: "<b>(1.5) 55 - 59%</b><br/><b>(1) 50 - 54%</b><br/><span style=\"font-size:9.5px;\">Bermaksud Maqbul</span>",
            jawi: "<b>(1.5) 55 - 59%</b><br/><b>(1) 50 - 54%</b><br/><span style=\"font-size:9.5px;\">برمقصود مقبول</span>",
          },
          criteriaScale0: {
            th: "<b>(0) 0 - 49%</b><br/><span style=\"font-size:9.5px;\">ตก (Gagal)</span>",
            rumi: "<b>(0) 0 - 49%</b><br/><span style=\"font-size:9.5px;\">Bermaksud Gagal</span>",
            jawi: "<b>(0) 0 - 49%</b><br/><span style=\"font-size:9.5px;\">برمقصود ݢاݢل</span>",
          },
        };
        const p6 = (key: string): string => {
          const item = por6Dict[key];
          if (!item) return key;
          if (exportLanguage === "ms-rumi") return item.rumi;
          if (exportLanguage === "ms-jawi") return item.jawi;
          return item.th;
        };

        const displaySchoolLogoUrl = schoolLogoUrl || "/logo.png";
        const displaySchoolName = exportLanguage === "ms-jawi"
          ? (schoolData?.name_jawi || schoolData?.name || schoolName || "")
          : exportLanguage === "ms-rumi"
            ? (schoolData?.name_en || schoolData?.name || schoolName || "")
            : (schoolData?.name || schoolName || "");
        const displaySchoolVillage = exportLanguage === "ms-jawi"
          ? (schoolData?.village_jawi || schoolData?.village_thai || "")
          : exportLanguage === "ms-rumi"
            ? (schoolData?.village_rumi || schoolData?.village_thai || "")
            : (schoolData?.village_thai || "");

        const reportCardsHTML = targetStudents.map((st, sIdx) => {
          // --- PAGE 1: Subjects & Grades Table ---
          let term1CoreSum = 0;
          let term2CoreSum = 0;
          let hasT1Core = false;
          let hasT2Core = false;

          const coreSubjectRows = coreSubjects.map((sub, idx) => {
            const sc = (st.subjectScores as any)[sub.id];
            const t1 = sc?.term1Score;
            const t2 = sc?.term2Score;
            const tot = sc?.total;

            if (t1 !== null && t1 !== undefined) {
              term1CoreSum += t1;
              hasT1Core = true;
            }
            if (t2 !== null && t2 !== undefined) {
              term2CoreSum += t2;
              hasT2Core = true;
            }

            const maxSubObj = combinedSubjectMap.get(sub.id) || sub;
            const subMax = (Number(maxSubObj.midterm_max_score) || 50) + (Number(maxSubObj.final_max_score) || 50);
            const pct = (tot !== null && tot !== undefined && subMax > 0) ? Math.round((tot / subMax) * 100) : null;

            return `
              <tr>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;font-weight:bold;">${idx + 1}</td>
                <td style="padding:4px 8px;text-align:${pageTextAlign};border:1px solid #000;font-size:13px;font-weight:bold;">${getSubjectDisplayName(sub, exportLanguage)}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">${t1 !== null && t1 !== undefined ? t1 : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">${t2 !== null && t2 !== undefined ? t2 : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12.5px;font-weight:bold;">${tot !== null && tot !== undefined ? tot : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">${pct !== null ? `${pct}%` : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;font-weight:bold;">${sc?.gradeStr && sc.gradeStr !== "—" ? sc.gradeStr : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">&nbsp;</td>
              </tr>
            `;
          }).join("");

          const activitySubjectRows = activitySubjects.map((sub, idx) => {
            const sc = (st.subjectScores as any)[sub.id];
            const tot = sc?.total;
            return `
              <tr>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;font-weight:bold;">${coreSubjects.length + idx + 1}</td>
                <td style="padding:4px 8px;text-align:${pageTextAlign};border:1px solid #000;font-size:13px;font-weight:bold;">${getSubjectDisplayName(sub, exportLanguage)}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">${sc?.term1Score !== null && sc?.term1Score !== undefined ? sc.term1Score : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">${sc?.term2Score !== null && sc?.term2Score !== undefined ? sc.term2Score : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12.5px;font-weight:bold;">${tot !== null && tot !== undefined ? tot : ""}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">—</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;font-weight:bold;">${sc?.passed ? p6("passText") : p6("failText")}</td>
                <td style="padding:4px;text-align:center;border:1px solid #000;font-size:12px;">&nbsp;</td>
              </tr>
            `;
          }).join("");

          let taqdirText = "";
          if (st.percentage >= 80) {
            taqdirText = exportLanguage === "ms-jawi" ? "ممتاز" : exportLanguage === "ms-rumi" ? "Mumtaz" : "ดีเยี่ยม (ممتاز)";
          } else if (st.percentage >= 70) {
            taqdirText = exportLanguage === "ms-jawi" ? "جيد جدا" : exportLanguage === "ms-rumi" ? "Jayyid Jiddan" : "ดีมาก (جيد جدا)";
          } else if (st.percentage >= 60) {
            taqdirText = exportLanguage === "ms-jawi" ? "جيد" : exportLanguage === "ms-rumi" ? "Jayyid" : "ดี (جيد)";
          } else if (st.percentage >= 50) {
            taqdirText = exportLanguage === "ms-jawi" ? "مقبول" : exportLanguage === "ms-rumi" ? "Maqbul" : "ผ่าน (مقبول)";
          } else {
            taqdirText = exportLanguage === "ms-jawi" ? "ݢاݢل" : exportLanguage === "ms-rumi" ? "Gagal" : "ตก (ݢاݢل)";
          }

          const totalBodyRows = 1 + coreSubjects.length + (activitySubjects.length > 0 ? 1 + activitySubjects.length : 0) + 4;

          const rawStudentId = String(st.student_id || "").trim();
          const studentIdStr = rawStudentId.padEnd(4, " ");
          const idBoxWidth = studentIdStr.length > 8 ? 20 : 24;
          const idBoxFontSize = studentIdStr.length > 8 ? 11.5 : 13;
          const idBoxesHTML = studentIdStr.split("").map((ch, idx) =>
            `<div style="width:${idBoxWidth}px;height:24px;border:1.5px solid #000;${idx > 0 ? "border-left:0;" : ""}display:flex;align-items:center;justify-content:center;font-size:${idBoxFontSize}px;font-weight:bold;font-family:monospace;box-sizing:border-box;">${ch.trim()}</div>`
          ).join("");

          let activitiesListHTML = "";
          if (classActivitySubjects.length > 0) {
            activitiesListHTML = classActivitySubjects.map(sub => {
              const subKey = sub.name?.trim().toLowerCase();
              const matchSub = (g: any) => {
                const gSub = g.subject?.trim().toLowerCase();
                return gSub === subKey;
              };
              const gT1 = allGrades.find(g => g.student_id === st.student_id && g.term === term1Key && matchSub(g));
              const gT2 = allGrades.find(g => g.student_id === st.student_id && g.term === term2Key && matchSub(g));
              const t1Score = (gT1 && (gT1.midterm_score !== null || gT1.final_score !== null))
                ? (Number(gT1.midterm_score) || 0) + (Number(gT1.final_score) || 0)
                : null;
              const t2Score = (gT2 && (gT2.midterm_score !== null || gT2.final_score !== null))
                ? (Number(gT2.midterm_score) || 0) + (Number(gT2.final_score) || 0)
                : null;
              const gSingle = allGrades.find(g => g.student_id === st.student_id && matchSub(g));
              const fallbackScore = (gSingle && (gSingle.midterm_score !== null || gSingle.final_score !== null))
                ? (Number(gSingle.midterm_score) || 0) + (Number(gSingle.final_score) || 0)
                : null;

              const actEval = evaluateActivitySubject(sub, st.student_id, t1Score, t2Score, fallbackScore);
              const isPassed = actEval.passed;

              return `
                <tr>
                  <td style="padding:6px 10px;text-align:${pageTextAlign};border:1px solid #000;font-weight:bold;font-size:13px;">${getSubjectDisplayName(sub, exportLanguage)}</td>
                  <td style="text-align:center;border:1px solid #000;font-size:16px;font-weight:bold;color:#16a34a;">${isPassed ? "✓" : ""}</td>
                  <td style="text-align:center;border:1px solid #000;font-size:16px;font-weight:bold;color:#dc2626;">${!isPassed ? "✓" : ""}</td>
                </tr>
              `;
            }).join("");
          } else {
            activitiesListHTML = `
              <tr><td style="padding:8px 10px;text-align:${pageTextAlign};border:1px solid #000;font-size:13px;">—</td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td></tr>
              <tr><td style="padding:8px 10px;text-align:${pageTextAlign};border:1px solid #000;font-size:13px;">—</td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td></tr>
            `;
          }

          let akhlaqRowsHTML = "";
          if (activeEvalTopics.length > 0) {
            akhlaqRowsHTML = activeEvalTopics.map(tp => {
              const rating = evalMap.get(st.student_id)?.get(`character:${tp.id}`) ?? evalMap.get(st.student_id)?.get(`character:${String(tp.id)}`);
              const displayName = getTopicNameLabel(tp, exportLanguage);
              return `
                <tr>
                  <td style="padding:4.5px 10px;text-align:${pageTextAlign};border:1px solid #000;font-size:12.5px;">— ${displayName}</td>
                  <td style="text-align:center;border:1px solid #000;font-size:15px;font-weight:bold;color:#d97706;">${rating === 1 ? "✓" : ""}</td>
                  <td style="text-align:center;border:1px solid #000;font-size:15px;font-weight:bold;color:#2563eb;">${rating === 2 ? "✓" : ""}</td>
                  <td style="text-align:center;border:1px solid #000;font-size:15px;font-weight:bold;color:#16a34a;">${rating === 3 ? "✓" : ""}</td>
                </tr>
              `;
            }).join("");
          } else {
            // กรณีแอดมินยังไม่ได้กำหนดหัวข้อ — แสดงแถวว่าง ไม่ใส่หัวข้อจำลอง
            akhlaqRowsHTML = `
              <tr><td style="padding:8px 10px;border:1px solid #000;">&nbsp;</td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td></tr>
              <tr><td style="padding:8px 10px;border:1px solid #000;">&nbsp;</td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td></tr>
              <tr><td style="padding:8px 10px;border:1px solid #000;">&nbsp;</td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td><td style="border:1px solid #000;"></td></tr>
            `;
          }

          return `
            <!-- ===== PAGE 1 ===== -->
            <div class="po6-page po6-page-1">
              <div class="po6-header">
                ${isRTL ? `
                  <div class="po6-badge-box">ปอ.6</div>
                  <div class="po6-title-box">
                    <h1 class="po6-title">${p6("reportTitle")}</h1>
                    <div class="po6-subtitle">${p6("academicYear")} <span class="po6-dotted-val" style="min-width:100px;font-weight:bold;">${setting.academic_year}</span></div>
                  </div>
                  <div class="po6-logo-box">
                    <img src="${displaySchoolLogoUrl}" alt="Logo" class="po6-logo" onerror="this.style.visibility='hidden'" />
                  </div>
                ` : `
                  <div class="po6-logo-box">
                    <img src="${displaySchoolLogoUrl}" alt="Logo" class="po6-logo" onerror="this.style.visibility='hidden'" />
                  </div>
                  <div class="po6-title-box">
                    <h1 class="po6-title">${p6("reportTitle")}</h1>
                    <div class="po6-subtitle">${p6("academicYear")} <span class="po6-dotted-val" style="min-width:100px;font-weight:bold;">${setting.academic_year}</span></div>
                  </div>
                  <div class="po6-badge-box">ปอ.6</div>
                `}
              </div>

              <div class="po6-student-info">
                <div class="po6-info-line">
                  <div class="po6-id-boxes">${idBoxesHTML}</div>
                  <div class="po6-info-field">
                    <span>${p6("village")}</span>
                    <span class="po6-dotted-val" style="min-width:140px;font-weight:bold;">${displaySchoolVillage}</span>
                  </div>
                  <div class="po6-info-field" style="flex:1;">
                    <span>${p6("school")}</span>
                    <span class="po6-dotted-val" style="width:100%;font-weight:bold;">${displaySchoolName}</span>
                  </div>
                </div>

                <div class="po6-info-line" style="margin-top:6px;">
                  <div class="po6-info-field" style="flex:1;">
                    <span>${p6("studentName")}</span>
                    <span class="po6-dotted-val" style="width:100%;font-weight:bold;">${st.name}</span>
                  </div>
                </div>

                <div class="po6-info-line" style="margin-top:6px;">
                  <div class="po6-info-field" style="flex:1;">
                    <span>${p6("classroom")}</span>
                    <span class="po6-dotted-val" style="width:100%;font-weight:bold;">${getClassroomDisplayName(classroom, exportLanguage)}</span>
                  </div>
                  <div class="po6-info-field">
                    <span>${p6("deskNumber")}</span>
                    <span class="po6-dotted-val" style="min-width:100px;text-align:center;font-weight:bold;">${st.student_number || "-"}</span>
                  </div>
                </div>
              </div>

              <div class="po6-section-title">${p6("studyTime")}</div>
              <table class="po6-table">
                <thead>
                  <tr>
                    <th rowspan="2" style="width:15%;">${p6("academicYear")}</th>
                    <th rowspan="2" style="width:18%;">${p6("totalTime")}</th>
                    <th colspan="4">${p6("timeDays")}</th>
                    <th rowspan="2" style="width:15%;">${p6("percent")}</th>
                  </tr>
                  <tr>
                    <th style="width:13%;">${p6("present")}</th>
                    <th style="width:13%;">${p6("absent")}</th>
                    <th style="width:13%;">${p6("sick")}</th>
                    <th style="width:13%;">${p6("holiday")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="font-weight:bold;">${setting.academic_year}</td>
                    <td></td><td></td><td></td><td></td><td></td><td></td>
                  </tr>
                </tbody>
              </table>

              <div class="po6-section-title" style="margin-top:10px;">${p6("academicEvaluation")}</div>
              <table class="po6-table">
                <thead>
                  <tr>
                    <th rowspan="2" style="width:26px;">${p6("no")}</th>
                    <th rowspan="2" style="text-align:${pageTextAlign};">${p6("subject")}</th>
                    <th rowspan="2" style="width:48px;">${p6("semester1")}</th>
                    <th rowspan="2" style="width:48px;">${p6("semester2")}</th>
                    <th rowspan="2" style="width:48px;">${p6("generalSum")}</th>
                    <th rowspan="2" style="width:48px;">${p6("percent")}</th>
                    <th colspan="2" style="width:90px;">${p6("resultDecision")}</th>
                    <th rowspan="2" style="width:130px;">${p6("remark")}</th>
                  </tr>
                  <tr>
                    <th style="width:45px;">${p6("gradeNormal")}</th>
                    <th style="width:45px;">${p6("reExam")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colspan="2" style="background:#cbd5e1;font-weight:bold;text-align:${pageTextAlign};padding:4px 8px;font-size:12px;">${p6("coreSubjects")}</td>
                    <td colspan="6" style="background:#94a3b8;"></td>
                    <td rowspan="${totalBodyRows}" class="po6-mulahezah-cell">
                      <div class="po6-mulahezah-content">
                        <div style="font-weight:bold;font-size:11.5px;margin-bottom:6px;">${p6("criteriaSidebarTitle")}</div>
                        <div style="margin-bottom:6px;">${p6("criteriaScale4")}</div>
                        <div style="margin-bottom:6px;">${p6("criteriaScale3")}</div>
                        <div style="margin-bottom:6px;">${p6("criteriaScale2")}</div>
                        <div style="margin-bottom:6px;">${p6("criteriaScale1")}</div>
                        <div>${p6("criteriaScale0")}</div>
                      </div>
                    </td>
                  </tr>
                  ${coreSubjectRows}
                  ${activitySubjects.length > 0 ? `
                    <tr>
                      <td colspan="2" style="background:#cbd5e1;font-weight:bold;text-align:${pageTextAlign};padding:4px 8px;font-size:12px;">${p6("additionalSubjects")}</td>
                      <td colspan="6" style="background:#94a3b8;"></td>
                    </tr>
                    ${activitySubjectRows}
                  ` : ''}
                  <tr>
                    <td colspan="2" style="font-weight:bold;text-align:center;background:#f8fafc;">${p6("generalSum")}</td>
                    <td style="text-align:center;font-weight:bold;">${hasT1Core ? term1CoreSum : ""}</td>
                    <td style="text-align:center;font-weight:bold;">${hasT2Core ? term2CoreSum : ""}</td>
                    <td style="text-align:center;font-weight:bold;">${st.totalMainScore}</td>
                    <td></td><td></td><td></td>
                  </tr>
                  <tr>
                    <td colspan="2" style="font-weight:bold;text-align:center;background:#f8fafc;">${p6("percent")}</td>
                    <td style="text-align:center;font-weight:bold;color:#2563eb;">${st.term1Percentage !== null && st.term1Percentage !== undefined ? `${st.term1Percentage.toFixed(1)}%` : ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#2563eb;">${st.term2Percentage !== null && st.term2Percentage !== undefined ? `${st.term2Percentage.toFixed(1)}%` : ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#2563eb;">${st.percentage.toFixed(1)}%</td>
                    <td></td><td></td><td></td>
                  </tr>
                  <tr>
                    <td colspan="2" style="font-weight:bold;text-align:center;background:#f8fafc;">${p6("taqdirLabel")}</td>
                    <td style="text-align:center;font-weight:bold;color:#047857;font-size:11px;">${st.term1Taqdir || ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#047857;font-size:11px;">${st.term2Taqdir || ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#047857;font-size:11px;">${taqdirText}</td>
                    <td></td><td></td><td></td>
                  </tr>
                  <tr>
                    <td colspan="2" style="font-weight:bold;text-align:center;background:#f8fafc;">${p6("rankingLabel")}</td>
                    <td style="text-align:center;font-weight:bold;color:#6d28d9;">${st.term1Rank ? st.term1Rank : ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#6d28d9;">${st.term2Rank ? st.term2Rank : ""}</td>
                    <td style="text-align:center;font-weight:bold;color:#6d28d9;">${st.rank ? st.rank : ""}</td>
                    <td></td><td></td><td></td>
                  </tr>
                </tbody>
              </table>

              <div class="po6-signatures">
                <div class="po6-sig-box">
                  <div class="po6-sig-slot">${homeroomTeacherSigImg}</div>
                  <div class="po6-sig-line"></div>
                  <div class="po6-sig-name">( ${homeroomTeacherNames} )</div>
                  <div class="po6-sig-role">${p6("homeroomTeacherRole")}</div>
                </div>
                <div class="po6-sig-box">
                  <div class="po6-sig-slot">${academicHeadSigImg}</div>
                  <div class="po6-sig-line"></div>
                  <div class="po6-sig-name">( ${setting.academic_head || "...................................................."} )</div>
                  <div class="po6-sig-role">${p6("academicHeadRole")}</div>
                </div>
              </div>
            </div>

            <!-- ===== PAGE 2 ===== -->
            <div class="po6-page po6-page-2 ${sIdx < targetStudents.length - 1 ? 'po6-student-break' : ''}">
              <div class="po6-section-title" style="margin-top:0;">${p6("activitySectionTitle")}</div>
              <table class="po6-table" style="margin-bottom:10px;">
                <thead>
                  <tr>
                    <th style="text-align:${pageTextAlign};">${p6("activityHeader")}</th>
                    <th style="width:130px;text-align:center;">${p6("passText")}</th>
                    <th style="width:130px;text-align:center;">${p6("failText")}</th>
                  </tr>
                </thead>
                <tbody>
                  ${activitiesListHTML}
                </tbody>
              </table>

              <div class="po6-section-title">${p6("akhlaqSectionTitle")}</div>
              <table class="po6-table" style="margin-bottom:10px;">
                <thead>
                  <tr>
                    <th style="text-align:${pageTextAlign};">${p6("akhlaqHeader")}</th>
                    <th style="width:90px;text-align:center;">${p6("moderate")}</th>
                    <th style="width:90px;text-align:center;">${p6("good")}</th>
                    <th style="width:90px;text-align:center;">${p6("veryGood")}</th>
                  </tr>
                </thead>
                <tbody>
                  ${akhlaqRowsHTML}
                </tbody>
              </table>

              <div class="po6-teacher-opinion">
                <div>${p6("teacherOpinion")} .........................................................................................................................................</div>
                <div>..................................................................................................................................................................</div>
                <div>..................................................................................................................................................................</div>
                <div>..................................................................................................................................................................</div>
              </div>

              <div style="display:flex;justify-content:center;margin-top:8px;">
                <div class="po6-sig-box">
                  <div class="po6-sig-slot">${homeroomTeacherSigImg}</div>
                  <div class="po6-sig-line"></div>
                  <div class="po6-sig-name">( ${homeroomTeacherNames} )</div>
                  <div class="po6-sig-role">${p6("homeroomTeacherRole")}</div>
                </div>
              </div>

              <div class="po6-passing-criteria">
                <div style="font-weight:bold;margin-bottom:4px;">${p6("passingCriteriaTitle")}</div>
                <div>${p6("criteria1")}</div>
                <div>${p6("criteria2")}</div>
                <div>${p6("criteria3")}</div>
              </div>

              <div class="po6-signatures" style="margin-top:10px;">
                <div class="po6-sig-box">
                  <div class="po6-sig-slot">${academicHeadSigImg}</div>
                  <div class="po6-sig-line"></div>
                  <div class="po6-sig-name">( ${setting.academic_head || "...................................................."} )</div>
                  <div class="po6-sig-role">${p6("academicHeadRole")}</div>
                </div>
                <div class="po6-sig-box">
                  <div class="po6-sig-slot"></div>
                  <div class="po6-sig-line"></div>
                  <div class="po6-sig-name">( .................................................... )</div>
                  <div class="po6-sig-role">${p6("imamRole")}</div>
                </div>
              </div>
            </div>
          `;
        }).join("");

        win.document.write(`
          <!DOCTYPE html>
          <html dir="${pageDir}" lang="${pageLang}">
          <head>
            <title>${p6("docTitle")} - ${setting.academic_year} - ${getClassroomDisplayName(classroom, exportLanguage)}</title>
            <meta charset="utf-8" />
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Cairo:wght@400;600;700&family=Sarabun:wght@300;400;500;600;700&display=swap');
              * { box-sizing: border-box; margin: 0; padding: 0; }
              body {
                font-family: ${pageFont};
                margin: 0;
                background: #f1f5f9;
                color: #000;
                direction: ${pageDir};
                text-align: ${pageTextAlign};
              }
              :root { --fs: 1; }
              .toolbar {
                position: fixed;
                top: 12px;
                ${isRTL ? "left: 12px;" : "right: 12px;"}
                display: flex;
                align-items: center;
                gap: 8px;
                z-index: 100;
              }
              .toolbar button.print-btn {
                padding: 9px 18px;
                background: #1d4ed8;
                color: white;
                border: 0;
                border-radius: 8px;
                font-weight: 700;
                font-size: 13px;
                cursor: pointer;
                box-shadow: 0 4px 12px rgba(29, 78, 216, 0.3);
              }
              .toolbar button.print-btn:hover {
                background: #1e40af;
              }
              .po6-page {
                width: 210mm;
                min-height: 297mm;
                padding: 10mm 12mm;
                margin: 16px auto;
                background: #fff;
                box-shadow: 0 4px 20px rgba(0,0,0,0.08);
                position: relative;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
              }
              .po6-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 2px solid #000;
                padding-bottom: 6px;
                margin-bottom: 6px;
              }
              .po6-badge-box {
                font-size: 14px;
                font-weight: 900;
                border: 2px solid #000;
                padding: 2px 8px;
                display: inline-block;
              }
              .po6-title-box {
                text-align: center;
                flex: 1;
              }
              .po6-title {
                font-size: 16.5px;
                font-weight: 900;
                letter-spacing: 0.3px;
              }
              .po6-subtitle {
                font-size: 13px;
                margin-top: 2px;
              }
              .po6-logo-box {
                width: 56px;
                height: 56px;
                display: flex;
                align-items: center;
                justify-content: center;
              }
              .po6-logo {
                max-width: 52px;
                max-height: 52px;
                object-fit: contain;
              }
              .po6-student-info {
                margin: 4px 0 8px;
                font-size: 12px;
              }
              .po6-info-line {
                display: flex;
                align-items: center;
                gap: 12px;
              }
              .po6-info-field {
                display: flex;
                align-items: center;
                gap: 6px;
              }
              .po6-id-boxes {
                display: flex;
                gap: 0;
                direction: ltr;
                flex-shrink: 0;
              }
              .po6-dotted-val {
                display: inline-block;
                border-bottom: 1px dotted #000;
                padding: 0 6px;
                text-align: center;
              }
              .po6-section-title {
                font-size: 13.5px;
                font-weight: 800;
                text-align: center;
                margin: 8px 0 4px;
              }
              .po6-table {
                width: 100%;
                border-collapse: collapse;
                text-align: center;
                font-size: 11.5px;
              }
              .po6-table th, .po6-table td {
                border: 1px solid #000;
                padding: 2.5px 4px;
              }
              .po6-table th {
                background: #f8fafc;
                font-weight: bold;
              }
              .po6-mulahezah-cell {
                vertical-align: middle;
                padding: 6px 4px !important;
                background: #fff;
              }
              .po6-mulahezah-content {
                font-size: 10px;
                line-height: 1.4;
                text-align: center;
              }
              .po6-teacher-opinion {
                margin-top: 10px;
                font-size: 12px;
                line-height: 1.75;
                text-align: ${pageTextAlign};
              }
              .po6-passing-criteria {
                margin-top: 10px;
                border: 1px solid #000;
                border-radius: 4px;
                padding: 6px 10px;
                font-size: 11px;
                line-height: 1.5;
                text-align: ${pageTextAlign};
              }
              .po6-signatures {
                display: flex;
                justify-content: space-between;
                margin-top: 10px;
                padding: 0 40px;
              }
              .po6-sig-box {
                text-align: center;
                width: 220px;
                display: flex;
                flex-direction: column;
                align-items: center;
              }
              .po6-sig-slot {
                height: 34px;
                width: 100%;
                display: flex;
                align-items: flex-end;
                justify-content: center;
              }
              .po6-sig-line {
                width: 180px;
                border-bottom: 1px dotted #000;
                margin: 3px auto 4px;
              }
              .po6-sig-name {
                font-weight: bold;
                font-size: 12px;
              }
              .po6-sig-role {
                font-weight: bold;
                font-size: 12px;
                margin-top: 2px;
              }
              @media print {
                @page {
                  size: A4 portrait;
                  margin: 0;
                }
                .toolbar { display: none !important; }
                body {
                  margin: 0 !important;
                  padding: 0 !important;
                  background: #fff !important;
                  -webkit-print-color-adjust: exact;
                  print-color-adjust: exact;
                }
                .po6-page {
                  box-shadow: none !important;
                  margin: 0 auto !important;
                  padding: 8mm 12mm !important;
                  width: 210mm !important;
                  height: 296mm !important;
                  max-height: 296mm !important;
                  min-height: 0 !important;
                  overflow: hidden !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                  page-break-after: always !important;
                  break-after: page !important;
                }
                .po6-page:last-child {
                  page-break-after: auto !important;
                  break-after: auto !important;
                }
                .po6-student-break {
                  page-break-after: always !important;
                  break-after: page !important;
                }
              }
            </style>
          </head>
          <body>
            <div class="toolbar">
              <button type="button" class="print-btn" onclick="window.print()">${exportLanguage === "th" ? "🖨️ พิมพ์ / บันทึก PDF (Print)" : exportLanguage === "ms-rumi" ? "🖨️ Cetak / Simpan PDF (Print)" : "🖨️ چيتق / سيمڤن PDF (Print)"}</button>
            </div>
            ${reportCardsHTML}
          </body>
          </html>
        `);
        win.document.close(); return;
      }

      const reportCardsHTML = targetStudents.map((st, sIdx) => {
        const subjectRowsHTML = selectedSubjects.map((sub, idx) => {
          const sc = st.subjectScores[sub.id];
          const midText = sc && sc.midterm !== null ? sc.midterm : "—";
          const finText = sc && sc.final !== null ? sc.final : "—";
          const totalText = sc && sc.total !== null ? sc.total : "—";
          const gradeText = sc?.isActivity && sc.total !== null
            ? t(sc.passed ? "ผ่าน" : "ไม่ผ่าน")
            : (sc ? sc.gradeStr : "—");

          return `
            <tr>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${idx + 1}</td>
              <td dir="auto" style="padding:3.5px 8px;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:600;text-align:${alignLeftOrRight};">${getSubjectDisplayName(sub, exportLanguage)}</td>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${sub.subject_type === "activity" ? "-" : sub.credit_hours}</td>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${midText}</td>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${finText}</td>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:bold;">${totalText}</td>
              <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:extrabold;color:${sc?.isActivity ? '#0f172a' : '#4f46e5'};">${gradeText}</td>
            </tr>
          `;
        }).join("");

        const titleText = t("ใบรายงานผลการเรียนรายบุคคล");
        const subtitleText = `${t("ปีการศึกษา")} ${setting.academic_year} ${t("ภาคเรียนที่")} ${setting.term}`;

        return `
          <div class="report-card ${sIdx < targetStudents.length - 1 ? 'page-break' : ''}">
            <div class="header">
              ${schoolLogo}
              ${schoolName ? `<div class="school">${schoolName}</div>` : ''}
              <h1>${titleText}</h1>
              <h2>${subtitleText}</h2>
            </div>

            <div class="student-info">
              <div class="info-row"><span>${t("ชื่อ - นามสกุล")}:</span> <b>${st.name}</b></div>
              <div class="info-row"><span>${t("รหัสประจำตัว")}:</span> <b style="font-family:monospace;color:#4f46e5;">${st.student_id}</b></div>
              <div class="info-row"><span>${t("ชั้นเรียน")}:</span> <b>${t("ชั้น")} ${getClassroomDisplayName(classroom, exportLanguage)}</b></div>
              <div class="info-row"><span>${t("เลขที่")}:</span> <b>${st.student_number || "-"}</b></div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="width:40px;">${t("ลำดับ")}</th>
                  <th style="text-align:${alignLeftOrRight};">${exportLanguage === "th" ? "ชื่อวิชาเรียน" : exportLanguage === "ms-rumi" ? "Nama Subjek" : "نام ڤلاجران"}</th>
                  <th style="width:70px;">${t("หน่วยกิต")}</th>
                  <th style="width:80px;">${t("คะแนนเก็บ")}</th>
                  <th style="width:80px;">${t("คะแนนสอบ")}</th>
                  <th style="width:80px;">${t("คะแนนรวม")}</th>
                  <th style="width:70px;">${t("เกรด")}</th>
                </tr>
              </thead>
              <tbody>
                ${subjectRowsHTML}
              </tbody>
            </table>

            <div class="summary">
              <div><strong>${exportSumActivityScores ? t("คะแนนรวมทั้งหมด") : t("คะแนนรวมวิชาหลัก")}:</strong> ${st.totalMainScore} / ${st.maxPossibleMain}</div>
              <div><strong>${t("คิดเป็นร้อยละ")}:</strong> <span style="color:#2563eb;">${st.percentage.toFixed(1)}%</span></div>
              <div><strong>${t("เกรดเฉลี่ย (GPA)")}:</strong> <span style="color:#059669;">${st.gpa.toFixed(2)}</span></div>
              <div><strong>${t("อันดับในห้องเรียน")}:</strong> ${t("อันดับที่")} ${st.rank}</div>
              <div><strong>${t("อันดับในโรงเรียน")}:</strong> ${t("อันดับที่")} ${st.schoolRank}</div>
            </div>

            ${buildEvalSectionHTML(st.student_id)}

            <div class="signatures">
              <div class="sig-box">
                <div class="sig-slot">${homeroomTeacherSigImg}</div>
                <div class="sig-line"></div>
                <div><b>( ${homeroomTeacherNames} )</b></div>
                <div class="sig-role">${t("ครูประจำชั้น")}</div>
              </div>
              <div class="sig-box">
                <div class="sig-slot">${academicHeadSigImg}</div>
                <div class="sig-line"></div>
                <div><b>( ${setting.academic_head || "........................................................"} )</b></div>
                <div class="sig-role">${t("หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ")}</div>
              </div>
            </div>
          </div>
        `;
      }).join("");

      win.document.write(`
        <!DOCTYPE html>
        <html dir="${langDir}" lang="${exportLanguage === "ms-jawi" ? "ms-Arab" : exportLanguage}">
        <head>
          <title>${t("ใบรายงานผลการเรียนรายบุคคล")} - ${t("ชั้น")} ${classroom.name}</title>
          <meta charset="utf-8" />
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&family=Sarabun:wght@400;600;700&display=swap');
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: ${exportLanguage === "ms-jawi" ? "'Noto Naskh Arabic'" : "Sarabun"}, sans-serif;
              margin: 5mm;
              background: #eee;
              color: #111;
              direction: ${langDir};
              text-align: ${alignLeftOrRight};
            }
            .toolbar {
              position: fixed;
              top: 12px;
              ${exportLanguage === "ms-jawi" ? "left: 12px;" : "right: 12px;"}
              display: flex;
              align-items: center;
              gap: 8px;
              z-index: 100;
            }
            .toolbar button {
              padding: 9px 14px;
              background: #1d4ed8;
              color: white;
              border: 0;
              border-radius: 7px;
              font-weight: 700;
              cursor: pointer;
            }
            .fs-controls {
              display: flex;
              align-items: center;
              gap: 6px;
              background: white;
              padding: 6px 12px;
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
              font-size: 12px;
              font-weight: 600;
            }
            .fs-btn {
              min-width: 28px;
              height: 28px;
              border: 1px solid #cbd5e1;
              background: #f8fafc;
              border-radius: 6px;
              font-weight: 700;
              cursor: pointer;
            }
            .fs-btn:hover { background: #e2e8f0; }
            .fs-val { min-width: 42px; text-align: center; color: #4f46e5; }
            .report-card {
              width: 210mm;
              height: 297mm;
              max-height: 297mm;
              margin: 10px auto;
              background: #fff;
              padding: 10mm 15mm;
              transform-origin: top center;
              border: 0;
              box-sizing: border-box;
              overflow: hidden;
              page-break-inside: avoid;
              break-inside: avoid;
              box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              padding-top: 2mm;
              margin-bottom: 2.5mm;
            }
            .logo {
              width: 46px;
              height: 46px;
              object-fit: contain;
              margin-bottom: 2px;
            }
            :root { --fs: 1; }
            .school {
              font-size: calc(14px * var(--fs));
              font-weight: 400;
              margin: 0 0 2px;
            }
            .header h1 {
              font-size: calc(16px * var(--fs));
              font-weight: 600;
              margin: 0;
            }
            .header h2 {
              font-size: calc(12px * var(--fs));
              font-weight: 400;
              margin: 2px 0 0;
              color: #555;
            }
            .student-info {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 2px 18px;
              margin: 2.5mm 0;
              padding: 2mm 0;
              font-size: calc(12px * var(--fs));
            }
            .info-row { line-height: 1.35; }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 2.5mm;
              font-size: calc(11.5px * var(--fs));
            }
            th, td {
              border: 1px solid #000;
              padding: 3px 4px;
              line-height: 1.2;
              background: #fff;
              text-align: center;
            }
            th { font-weight: 600; }
            .summary {
              margin-top: 0;
              border: 1px solid #000;
              padding: 2.5mm 3.5mm;
              font-size: calc(11.5px * var(--fs));
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 3px 8px;
            }
            .signatures {
              display: flex;
              justify-content: space-around;
              margin-top: 5mm;
              font-size: calc(12px * var(--fs));
              text-align: center;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .sig-box {
              width: 220px;
              display: flex;
              flex-direction: column;
              align-items: center;
            }
            .sig-slot {
              height: 46px;
              width: 100%;
              display: flex;
              align-items: flex-end;
              justify-content: center;
            }
            .sig-line {
              width: 180px;
              border-top: 1px dotted #000;
              margin: 4px auto 5px;
            }
            .sig-role {
              font-size: calc(11px * var(--fs));
              color: #555;
              margin-top: 2px;
            }
            .eval-section {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 12px;
              margin-bottom: 2.5mm;
            }
            .page-break {
              page-break-after: always;
              break-after: page;
            }
            @page {
              size: A4 portrait;
              margin: 0;
            }
            @media print {
              body {
                background: #fff !important;
                margin: 0 !important;
                padding: 0 !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .toolbar {
                display: none !important;
              }
              .report-card {
                margin: 0 auto !important;
                padding: 10mm 15mm !important;
                width: 210mm !important;
                height: 297mm !important;
                max-height: 297mm !important;
                border: 0 !important;
                box-shadow: none !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
              }
              .page-break {
                page-break-after: always !important;
                break-after: page !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="toolbar">
            <div class="fs-controls">
              <span>${t("ขนาดตัวอักษร")}</span>
              <button type="button" class="fs-btn" id="fs-dec">A−</button>
              <span class="fs-val" id="fs-val">100%</span>
              <button type="button" class="fs-btn" id="fs-inc">A+</button>
            </div>
            <button onclick="window.print()">🖨️ ${t("พิมพ์ / บันทึก PDF")}</button>
          </div>
          <script>
            (function() {
              var scale = 1;
              var MIN = 0.7, MAX = 1.6, STEP = 0.1;
              try {
                var saved = parseFloat(localStorage.getItem('tdk-export-individual-fs'));
                if (saved >= MIN && saved <= MAX) scale = saved;
              } catch(e) {}

              var dec = document.getElementById('fs-dec');
              var inc = document.getElementById('fs-inc');
              var val = document.getElementById('fs-val');

              function apply() {
                document.documentElement.style.setProperty('--fs', String(scale));
                val.textContent = Math.round(scale * 100) + '%';
                dec.disabled = scale <= MIN + 0.001;
                inc.disabled = scale >= MAX - 0.001;
                try { localStorage.setItem('tdk-export-individual-fs', String(scale)); } catch(e) {}
              }

              dec.onclick = function() {
                scale = Math.max(MIN, Math.round((scale - STEP) * 10) / 10);
                apply();
              };
              inc.onclick = function() {
                scale = Math.min(MAX, Math.round((scale + STEP) * 10) / 10);
                apply();
              };

              apply();
            })();
          </script>
          ${reportCardsHTML}
        </body>
        </html>
      `);
    }

    win.document.close();
  };
  useEffect(() => {
    if (!token || !selectedSubjectSettingId || scheduleEntries.length === 0 || subjectsList.length === 0) return;
    scheduleEntries.forEach(e => {
      if (e.teacher_id !== null) return;
      if (autoFixedScheduleEntries.current.has(e.id)) return;
      const subj = subjectsList.find(s => s.id === e.subject_id);
      if (!subj?.teacher_ids || subj.teacher_ids.length !== 1) return;
      autoFixedScheduleEntries.current.add(e.id);
      handleScheduleTeacherChange(Number(e.day_of_week), e.period_id, e.subject_id, subj.teacher_ids[0], e.id);
    });
  }, [scheduleEntries, subjectsList, token, selectedSubjectSettingId]);

  const handleEditUser = (user: DBUser) => {
    setModalMode("edit");
    setEditingUser(user);
    setUsername(user.username);
    setPassword("");
    setRole(user.role);
    setStudentId(user.student_id || "");
    setEmail(user.email || "");
    setIsClerical(user.is_clerical || false);
    setTeacherColor(user.color || "#1d4ed8");
    setValidationError("");
    setIsUserModalOpen(true);
  };

  const handleAddUser = () => {
    setModalMode("add");
    setEditingUser(null);
    setName("");
    setUsername("");
    setPassword("");
    setRole("student");
    setStudentId("");
    setEmail("");
    setIsClerical(false);
    setTeacherColor("#1d4ed8");
    setValidationError("");
    setIsUserModalOpen(true);
  };

  const handleResignTeacher = async (teacher: DBUser) => {
    const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
    }[char] || char));
    const replacementOptions = users
      .filter(user => user.role === "teacher" && user.id !== teacher.id && user.status !== "resigned")
      .map(user => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.username)}</option>`)
      .join("");

    const result = await Swal.fire<{ reason: string; replacementId: string }>({
      title: `ให้ ${teacher.username} ลาออก?`,
      html: `
        <p style="margin:0 0 12px;color:var(--muted-foreground);font-size:14px;text-align:left">บัญชีจะเข้าใช้งานต่อไม่ได้ คุณสามารถโอนวิชาและตารางสอนให้ครูคนอื่นได้ทันที</p>
        <label for="resignation-reason" style="display:block;text-align:left;font-weight:600;font-size:13px;margin-bottom:6px">เหตุผล (ไม่บังคับ)</label>
        <textarea id="resignation-reason" class="swal2-textarea" placeholder="เช่น ย้ายงาน / เกษียณ" style="margin:0;width:100%;box-sizing:border-box"></textarea>
        <label for="replacement-teacher" style="display:block;text-align:left;font-weight:600;font-size:13px;margin:14px 0 6px">โอนงานให้ครู</label>
        <select id="replacement-teacher" class="swal2-select" style="margin:0;width:100%">
          <option value="">ยังไม่โอนย้าย (ยกเลิกการมอบหมายเดิม)</option>
          ${replacementOptions}
        </select>
      `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ยืนยันการลาออก",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--warning)",
      preConfirm: () => {
        const popup = Swal.getPopup();
        const reason = (popup?.querySelector("#resignation-reason") as HTMLTextAreaElement | null)?.value.trim() || "";
        const replacementId = (popup?.querySelector("#replacement-teacher") as HTMLSelectElement | null)?.value || "";
        return { reason, replacementId };
      },
    });
    if (!result.isConfirmed || !result.value) return;

    const response = await fetch(`/api/users/${teacher.id}/resign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        resignation_reason: result.value.reason,
        replacement_teacher_id: result.value.replacementId || null,
      }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      Swal.fire("ดำเนินการไม่สำเร็จ", error.error || "ไม่สามารถบันทึกการลาออกได้", "error");
      return;
    }
    const data = await response.json();
    if (token) await loadData(token);
    Swal.fire({
      icon: "success",
      title: "บันทึกการลาออกแล้ว",
      text: data.replacement_teacher_id
        ? `โอนรายวิชา ${data.transferred_subjects} รายวิชาให้ครูทดแทนแล้ว`
        : `ยกเลิกการมอบหมาย ${data.transferred_subjects} รายวิชาแล้ว`,
      confirmButtonColor: "var(--primary)",
    });
  };

  const handleSaveUserSubmit = async () => {
    if ((role === "student" || role === "teacher") && modalMode === "add") {
      if (!name.trim() && !username.trim()) { setValidationError("กรุณากรอก ชื่อ-นามสกุล หรือ Username อย่างน้อยหนึ่งอย่าง"); return; }
      if (role === "student" && !studentId.trim() && !name.trim() && !username.trim()) { setValidationError("กรุณากรอกข้อมูล"); return; }
    } else {
      if (!username.trim()) { setValidationError("กรุณากรอกชื่อผู้ใช้ (Username)"); return; }
      if (modalMode === "add" && !password.trim()) { setValidationError("กรุณากรอกรหัสผ่าน (Password)"); return; }
      if (role === "student" && !studentId.trim()) { setValidationError("กรุณากรอกรหัสนักเรียน (Student ID)"); return; }
    }

    const body: Record<string, unknown> = {
      name: name.trim() || undefined,
      username: username.trim() || undefined,
      role,
      email: email.trim() || null,
      ...(password.trim() ? { password: password.trim() } : {}),
      ...(role === "student" ? { student_id: studentId === "none" ? null : (studentId.trim() || undefined) } : {}),
      ...(role === "teacher" ? {
        is_clerical: isClerical,
        color: teacherColor || null,
      } : {}),
    };

    const url = modalMode === "edit" && editingUser ? `/api/users/${editingUser.id}` : "/api/users";
    const method = modalMode === "edit" ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setValidationError(err.error || "บันทึกไม่สำเร็จ กรุณาลองใหม่");
      return;
    }

    setIsUserModalOpen(false);
    if (token) loadData(token);
    Swal.fire({
      icon: "success",
      title: modalMode === "add" ? "เพิ่มผู้ใช้สำเร็จ" : "แก้ไขข้อมูลสำเร็จ",
      text: modalMode === "add" ? "เพิ่มบัญชีผู้ใช้งานในระบบเรียบร้อยแล้ว" : "อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว",
      confirmButtonColor: "var(--primary)"
    });
  };

  const safeUsers = Array.isArray(users) ? users : [];
  const filteredUsers = safeUsers.filter(u => {
    if (userSubTab === "all") return true;
    return u.role === userSubTab;
  });

  const totalUserPages = Math.ceil(filteredUsers.length / usersPerPage);
  const paginatedUsers = filteredUsers.slice((userCurrentPage - 1) * usersPerPage, userCurrentPage * usersPerPage);

  if (isLoggingOut) return <LoadingScreen title="กำลังออกจากระบบ..." subtitle="ขอบคุณที่ใช้งานระบบจัดการโรงเรียน" />;
  if (!isClient || loading || initialDataLoading) return <LoadingScreen title="กำลังโหลดข้อมูล..." subtitle="โปรดรอสักครู่ ระบบกำลังเตรียมข้อมูลสำหรับคุณ" />;

  // Do not render permission-dependent components while the redirect alert is open.
  if (!adminUser || !canAccessAdmin || filteredNavItems.length === 0) {
    return <LoadingScreen title="กำลังตรวจสอบสิทธิ์..." subtitle="โปรดรอสักครู่ ระบบกำลังพาคุณกลับไปยังหน้าที่เหมาะสม" />;
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink)] flex flex-col relative">
      {/* Header */}
      <AdminHeader
        adminUser={adminUser}
        selectedSchoolId={selectedSchoolId}
        onSchoolChange={setSelectedSchoolId}
        handleConnectGoogle={handleConnectGoogle}
        handleChangePassword={handleChangePassword}
        handleLogout={handleLogout}
      />

      <main className="flex-1 max-w-[1440px] mx-auto w-full px-3 sm:px-6 py-4 sm:py-6">
        <PermissionBanner />
        <div className="flex flex-wrap items-start gap-5">
          {/* Sidebar Rail */}
          <div className="w-full flex-[1_1_240px] lg:max-w-[268px] lg:self-stretch">
            <AdminSidebar
              navItems={filteredNavItems}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              adminYear={adminYear}
              adminTerm={adminTerm}
              isGradingActive={isGradingActive}
            />
          </div>

          {/* Main Content Area */}
          <div className="flex-[999_1_560px] min-w-0 overflow-hidden min-h-[500px]">
            {activeTabLoading ? <TabLoadingState /> : <>
            {activeTab === "dashboard" && (
              <DashboardTab
                adminYear={adminYear}
                adminTerm={adminTerm}
                users={users}
                students={students}
                classrooms={classrooms}
                subjectsList={subjectsList}
                schedulePeriods={schedulePeriods}
                settingsList={settingsList}
                startDate={startDate}
                endDate={endDate}
                isGradingActive={isGradingActive}
                navItems={filteredNavItems}
                setActiveTab={setActiveTab}
                token={token}
                selectedSettingId={selectedSettingId}
                selectedSchoolId={selectedSchoolId}
                onEnterScores={(settingId, studentCode) => {
                  setScoresSettingId(settingId);
                  setScoresViewMode("individual");
                  setScoresSelectedStudentId(studentCode);
                  setActiveTab("student-scores");
                }}
              />
            )}

            {activeTab === "users" && (
              <UsersTab
                users={users}
                onUpdateTeacherColor={handleUpdateTeacherColor}
                fileInputRef={fileInputRef}
                handleImportUsers={handleImportUsers}
                handleDownloadTemplate={handleDownloadTemplate}
                handleAddUser={handleAddUser}
                selectedUserIds={selectedUserIds}
                setSelectedUserIds={setSelectedUserIds}
                handleBulkDeleteUsers={handleBulkDeleteUsers}
                userSubTab={userSubTab}
                setUserSubTab={setUserSubTab}
                paginatedUsers={paginatedUsers}
                adminUser={adminUser}
                classrooms={classrooms}
                students={students}
                handleEditUser={handleEditUser}
                handleDeleteUser={handleDeleteUser}
                handleResignTeacher={handleResignTeacher}
                handleOpenExportScoreModal={handleOpenExportScoreModal}
                filteredUsers={filteredUsers}
                userCurrentPage={userCurrentPage}
                setUserCurrentPage={setUserCurrentPage}
                usersPerPage={usersPerPage}
                setUsersPerPage={setUsersPerPage}
                totalUserPages={totalUserPages}
              />
            )}

            {activeTab === "classrooms" && (
              <ClassroomsTab
                settingsList={settingsList}
                selectedSettingId={selectedSettingId}
                setSelectedSettingId={setSelectedSettingId}
                setSelectedClassroomIds={setSelectedClassroomIds}
                loadClassrooms={loadClassrooms}
                token={token}
                classrooms={classrooms}
                selectedClassroomIds={selectedClassroomIds}
                classroomFileInputRef={classroomFileInputRef}
                handleImportClassrooms={handleImportClassrooms}
                handleDownloadClassroomTemplate={handleDownloadClassroomTemplate}
                handleOpenExportScoreModal={handleOpenExportScoreModal}
                handleOpenCopyModal={handleOpenCopyModal}
                handleBulkDeleteClassrooms={handleBulkDeleteClassrooms}
                handleAddClassroom={handleAddClassroom}
                handleOpenAssignModal={handleOpenAssignModal}
                handleEditClassroom={handleEditClassroom}
                handleDeleteClassroom={handleDeleteClassroom}
                handleOpenHomeroomTeacherModal={(classroom) => setHomeroomTeacherClassroom(classroom)}
              />
            )}

            {activeTab === "students" && (
              <StudentsTab
                settingsList={settingsList}
                selectedSettingId={selectedSettingId}
                setSelectedSettingId={setSelectedSettingId}
                loadClassrooms={loadClassrooms}
                loadStudents={loadStudents}
                token={token}
                filteredStudents={filteredStudents}
                studentFilterClassroomId={studentFilterClassroomId}
                setStudentFilterClassroomId={setStudentFilterClassroomId}
                classrooms={classrooms}
                exportLanguage={exportLanguage}
                setExportLanguage={setExportLanguage}
                handleExportStudents={handleExportStudents}
                handleExportStudentsExcel={handleExportStudentsExcel}
                handleRandomStudentNumbers={handleRandomStudentNumbers}
                setStudents={setStudents}
                handleUpdateStudentNumber={handleUpdateStudentNumber}
                handleEditStudent={handleEditStudent}
                onViewStudentScores={(student) => {
                  setScoresViewMode("individual");
                  setScoresSelectedStudentId(student.student_id);
                  setActiveTab("student-scores");
                }}
              />
            )}

            {activeTab === "subjects" && (
              <SubjectsTab
                settingsList={settingsList}
                selectedSubjectSettingId={selectedSubjectSettingId}
                handleSelectSubjectSetting={handleSelectSubjectSetting}
                subjectsList={subjectsList}
                handleAddSubject={handleAddSubject}
                handleOpenCopySubjectsModal={handleOpenCopySubjectsModal}
                handleEditSubject={handleEditSubject}
                handleDeleteSubject={handleDeleteSubject}
                token={token}
              />
            )}

            {activeTab === "schedule" && (
              <ScheduleTab
                settingsList={settingsList}
                selectedSubjectSettingId={selectedSubjectSettingId}
                handleSelectSubjectSetting={handleSelectSubjectSetting}
                schedulePeriods={schedulePeriods}
                updatePeriodField={updatePeriodField}
                handleSavePeriod={handleSavePeriod}
                handleDeletePeriod={handleDeletePeriod}
                handleAddPeriod={handleAddPeriod}
                scheduleEntries={scheduleEntries}
                exportLanguage={exportLanguage}
                setExportLanguage={setExportLanguage}
                handleExportSchedule={handleExportSchedule}
                scheduleClassroomId={scheduleClassroomId}
                setScheduleClassroomId={setScheduleClassroomId}
                subjectClassrooms={subjectClassrooms}
                subjectsList={subjectsList}
                handleScheduleCellChange={handleScheduleCellChange}
                handleScheduleTeacherChange={handleScheduleTeacherChange}
                users={users}
                onUpdateTeacherColor={handleUpdateTeacherColor}
              />
            )}

            {activeTab === "rankings" && (
              <RankingsTab
                settingsList={settingsList}
                rankingsSettingId={rankingsSettingId}
                handleSelectRankingsSetting={handleSelectRankingsSetting}
                rankingsLoading={rankingsLoading}
                rankingsData={rankingsData}
                rankingsClassroomFilter={rankingsClassroomFilter}
                setRankingsClassroomFilter={setRankingsClassroomFilter}
                rankingsIncludeActivityScores={rankingsIncludeActivityScores}
                setRankingsIncludeActivityScores={setRankingsIncludeActivityScores}
                token={token}
                loadRankings={loadRankings}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === "yearly-average" && (
              <YearlyAverageTab
                settingsList={settingsList}
                yearlyAvgSettingId={yearlyAvgSettingId}
                handleSelectYearlyAvgSetting={handleSelectYearlyAvgSetting}
                yearlyAvgLoading={yearlyAvgLoading}
                yearlyAvgAvailable={yearlyAvgAvailable}
                yearlyAvgReason={yearlyAvgReason}
                yearlyAvgData={yearlyAvgData}
                yearlyAvgSubjects={yearlyAvgSubjects}
                yearlyAvgGrades={yearlyAvgGrades}
                yearlyAvgClassroomFilter={yearlyAvgClassroomFilter}
                setYearlyAvgClassroomFilter={setYearlyAvgClassroomFilter}
                token={token}
                loadYearlyAverage={loadYearlyAverage}
                handleOpenExportScoreModal={handleOpenExportScoreModal}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === "export-grades" && (
              <ExportGradesTab
                exportMode={exportMode}
                setExportMode={setExportMode}
                exportLanguage={exportLanguage}
                setExportLanguage={setExportLanguage}
                exportSettingId={exportSettingId}
                setExportSettingId={setExportSettingId}
                exportClassroomId={exportClassroomId}
                setExportClassroomId={setExportClassroomId}
                exportStudentId={exportStudentId}
                setExportStudentId={setExportStudentId}
                includeActivitySubjects={includeActivitySubjects}
                setIncludeActivitySubjects={setIncludeActivitySubjects}
                exportSumActivityScores={exportSumActivityScores}
                setExportSumActivityScores={setExportSumActivityScores}
                exportSubjectList={exportSubjectList}
                exportSelectedSubjectIds={exportSelectedSubjectIds}
                setExportSelectedSubjectIds={setExportSelectedSubjectIds}
                settingsList={settingsList}
                classrooms={exportClassrooms}
                students={exportStudents}
                moveExportSubjectUp={moveExportSubjectUp}
                moveExportSubjectDown={moveExportSubjectDown}
                onExport={handleExecuteClassroomScoreExport}
                exportType={exportType}
                setExportType={setExportType}
                exportDataLoading={exportDataLoading}
              />
            )}

            {activeTab === "exam-signatures" && (
              <ExamSignaturesTab
                settingsList={settingsList}
                token={token}
                schoolId={selectedSchoolId || (adminUser as { school_id?: string } | null)?.school_id || "main"}
              />
            )}

            {activeTab === "grade-status" && (
              <GradeStatusTab
                settingsList={settingsList}
                gradeStatusSettingId={gradeStatusSettingId}
                handleSelectGradeStatusSetting={handleSelectGradeStatusSetting}
                gradeStatusLoading={gradeStatusLoading}
                gradeStatusData={gradeStatusData}
                gradeStatusSubTab={gradeStatusSubTab}
                setGradeStatusSubTab={setGradeStatusSubTab}
                selectedGradeStatusSubject={selectedGradeStatusSubject}
                setSelectedGradeStatusSubject={setSelectedGradeStatusSubject}
                openStudentDetail={openStudentDetail}
                token={token}
                loadGradeStatus={loadGradeStatus}
              />
            )}

            {activeTab === "student-scores" && (
              <StudentScoresTab
                settingsList={settingsList}
                scoresSettingId={scoresSettingId}
                handleSelectScoresSetting={handleSelectScoresSetting}
                scoresLoading={scoresLoading}
                scoresStudents={scoresStudents}
                scoresSubjects={scoresSubjects}
                scoresGrades={scoresGrades}
                scoresClassrooms={scoresClassrooms}
                scoresViewMode={scoresViewMode}
                setScoresViewMode={setScoresViewMode}
                scoresClassroomId={scoresClassroomId}
                setScoresClassroomId={setScoresClassroomId}
                scoresSelectedStudentId={scoresSelectedStudentId}
                setScoresSelectedStudentId={setScoresSelectedStudentId}
                token={token}
                onRefreshGrades={() => {
                  if (scoresSettingId && token) {
                    loadStudentScores(scoresSettingId, token);
                  }
                }}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === "evaluations" && (
              <EvaluationsTab
                settingsList={settingsList}
                evalSettingId={evalSettingId}
                handleSelectEvalSetting={handleSelectEvalSetting}
                evalLoading={evalLoading}
                evalTopics={evalTopics}
                evalStudents={evalStudents}
                evalClassrooms={evalClassrooms}
                evalClassroomId={evalClassroomId}
                setEvalClassroomId={setEvalClassroomId}
                evalSummary={evalSummary}
                evalTopicForm={evalTopicForm}
                setEvalTopicForm={setEvalTopicForm}
                evalSavingTopic={evalSavingTopic}
                onAddTopic={handleAddEvalTopic}
                onUpdateTopic={handleUpdateEvalTopic}
                onReorderTopic={handleReorderEvalTopic}
                onDeleteTopic={handleDeleteEvalTopic}
                onImportTopics={handleImportEvalTopics}
              />
            )}

            {activeTab === "settings" && (
              <SettingsTab
                settingsList={settingsList}
                isGradingActive={isGradingActive}
                adminYear={adminYear}
                adminTerm={adminTerm}
                startDate={startDate}
                endDate={endDate}
                handleAddSetting={handleAddSetting}
                handleEditSetting={handleEditSetting}
                handleDeleteSetting={handleDeleteSetting}
                classrooms={classrooms}
                token={token}
                schoolId={selectedSchoolId || (adminUser as { school_id?: string } | null)?.school_id || "main"}
                onSettingsUpdated={() => token && loadSettings(token)}
              />
            )}

            {activeTab === "duty" && (
              <DutyTab
                token={token}
                enabledNews={schoolEnabledModules.news !== false}
                enabledDuty={schoolEnabledModules.duty !== false}
              />
            )}
            {activeTab === "books" && <CorrespondenceTab />}
            {activeTab === "analytics" && (
              <AnalyticsDashboardTab
                settingsList={settingsList}
                selectedSettingId={selectedSettingId}
                setSelectedSettingId={setSelectedSettingId}
                token={token}
              />
            )}
            {activeTab === "achievement" && (
              <AchievementTab
                settingsList={settingsList}
                selectedSettingId={selectedSettingId}
                setSelectedSettingId={setSelectedSettingId}
                token={token}
              />
            )}
            {activeTab === "co-admins" && isFullAdmin && token && (
              <CoAdminsTab token={token} selectedSchoolId={selectedSchoolId} />
            )}
            {activeTab === "calendar" && token && (
              <CalendarTab
                events={calendarEvents}
                settingsList={settingsList}
                activeSettingId={selectedSettingId}
                onRefresh={() => loadCalendarEvents(token)}
                token={token}
                schoolParam={getSchoolParam("?")}
              />
            )}
            </>}
          </div>
        </div>
      </main>

      {/* User Modal */}
      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        modalMode={modalMode}
        editingUser={editingUser}
        validationError={validationError}
        name={name}
        setName={setName}
        username={username}
        setUsername={setUsername}
        password={password}
        setPassword={setPassword}
        email={email}
        setEmail={setEmail}
        role={role}
        setRole={setRole}
        studentId={studentId}
        setStudentId={setStudentId}
        students={students}
        onSave={handleSaveUserSubmit}
        isClerical={isClerical}
        setIsClerical={setIsClerical}
        color={teacherColor}
        setColor={setTeacherColor}
      />

      <HomeroomTeacherModal
        key={homeroomTeacherClassroom?.id ?? "none"}
        isOpen={!!homeroomTeacherClassroom}
        classroom={homeroomTeacherClassroom}
        classrooms={classrooms}
        teachers={users}
        onClose={() => setHomeroomTeacherClassroom(null)}
        onSave={async (teacherIds) => {
          if (!homeroomTeacherClassroom || !token || !selectedSettingId) return;
          const response = await fetch(`/api/classrooms/${homeroomTeacherClassroom.id}/homeroom-teacher`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ teacher_ids: teacherIds }),
          });
          if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            Swal.fire("ดำเนินการไม่สำเร็จ", error.error || "ไม่สามารถกำหนดครูประจำชั้นได้", "error");
            return;
          }
          const data = await response.json();
          const targetId = homeroomTeacherClassroom.id;
          setClassrooms((prev) =>
            prev.map((c) =>
              c.id === targetId
                ? {
                    ...c,
                    homeroom_teacher_ids: data.homeroom_teacher_ids ?? teacherIds,
                    homeroom_teacher_names: data.homeroom_teacher_names ?? c.homeroom_teacher_names,
                  }
                : c
            )
          );
          setHomeroomTeacherClassroom(null);
          void loadClassrooms(selectedSettingId, token);
          Swal.fire({ icon: "success", title: "บันทึกครูประจำชั้นแล้ว", confirmButtonColor: "var(--primary)" });
        }}
      />

      {/* Subject Modal */}
      <SubjectModal
        isOpen={isSubjectModalOpen}
        onClose={() => setIsSubjectModalOpen(false)}
        subjectModalMode={subjectModalMode}
        subjectSettingId={subjectSettingId}
        settingsList={settingsList}
        validationError={validationError}
        subjectName={subjectName}
        setSubjectName={setSubjectName}
        subjectTeacherIds={subjectTeacherIds}
        setSubjectTeacherIds={setSubjectTeacherIds}
        users={users}
        subjectType={subjectType}
        setSubjectType={setSubjectType}
        subjectHasScore={subjectHasScore}
        setSubjectHasScore={setSubjectHasScore}
        subjectCreditHours={subjectCreditHours}
        setSubjectCreditHours={setSubjectCreditHours}
        subjectMidtermMax={subjectMidtermMax}
        setSubjectMidtermMax={setSubjectMidtermMax}
        subjectFinalMax={subjectFinalMax}
        setSubjectFinalMax={setSubjectFinalMax}
        subjectClassrooms={subjectClassrooms}
        subjectClassroomIds={subjectClassroomIds}
        setSubjectClassroomIds={setSubjectClassroomIds}
        scoreDisabledClassroomIds={scoreDisabledClassroomIds}
        setScoreDisabledClassroomIds={setScoreDisabledClassroomIds}
        onSave={handleSaveSubjectSubmit}
      />

      {/* Copy Subjects Modal */}
      <CopySubjectsModal
        isOpen={isCopySubjectsModalOpen}
        onClose={() => setIsCopySubjectsModalOpen(false)}
        settingsList={settingsList}
        copySubjectsSourceId={copySubjectsSourceId}
        setCopySubjectsSourceId={setCopySubjectsSourceId}
        copySubjectsTargetId={copySubjectsTargetId}
        setCopySubjectsTargetId={setCopySubjectsTargetId}
        sourceSubjects={sourceSubjects}
        copySubjectsSelected={copySubjectsSelected}
        setCopySubjectsSelected={setCopySubjectsSelected}
        onSave={handleSaveCopySubjects}
      />

      {/* Copy Classrooms Modal */}
      <CopyClassroomsModal
        isOpen={isCopyModalOpen}
        onClose={() => setIsCopyModalOpen(false)}
        settingsList={settingsList}
        copySourceSettingId={copySourceSettingId}
        setCopySourceSettingId={setCopySourceSettingId}
        copyTargetSettingId={copyTargetSettingId}
        setCopyTargetSettingId={setCopyTargetSettingId}
        sourceClassrooms={sourceClassrooms}
        copyClassroomsMap={copyClassroomsMap}
        setCopyClassroomsMap={setCopyClassroomsMap}
        onSave={handleSaveCopyClassrooms}
      />

      {/* Assign Students Modal */}
      <AssignStudentsModal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        targetClassroom={targetClassroom}
        students={students}
        searchAssignStudent={searchAssignStudent}
        setSearchAssignStudent={setSearchAssignStudent}
        selectedStudentsForAssign={selectedStudentsForAssign}
        setSelectedStudentsForAssign={setSelectedStudentsForAssign}
        handleEditStudent={handleEditStudent}
        handleRemoveStudentFromClass={handleRemoveStudentFromClass}
        onSave={handleSaveAssignedStudents}
      />

      {/* Student Detail Modal */}
      <StudentDetailModal
        modalState={studentDetailModal}
        onClose={() => setStudentDetailModal((prev) => ({ ...prev, open: false }))}
      />
      {adminUser && <ChatWidget userId={adminUser.id} userRole="admin" />}
    </div>
  );
}

export default function AdminPortal() {
  return (
    <Suspense fallback={<LoadingScreen title="กำลังโหลดข้อมูล..." subtitle="โปรดรอสักครู่ ระบบกำลังตรวจสอบสิทธิ์การเข้าใช้งาน" />}>
      <AdminPortalContent />
    </Suspense>
  );
}
