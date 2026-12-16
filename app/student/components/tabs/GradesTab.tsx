import { useState, useEffect, useRef } from "react";
import Swal from "sweetalert2";
import { createRequestCache } from "../../../lib/requestCache";
import SubjectRow from "../SubjectRow";
import {
  Download,
  FileText,
  TrendingUp,
  Award,
  BarChart3,
  Clock,
  Star,
  Sparkles,
  Check,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { type DBGrade, type DBSubject, type DBClassroom, type CombinedActivityResult, getGradeInfo, PENDING_STYLE } from "../types";
import { assessScore, formatPercent, type ScoreSummary } from "../../../lib/studentScore";
import { getSchoolLogoUrl } from "../../../components/SchoolBrand";
import { getClassroomName } from "../../../lib/classroom";
import { escapeHtml } from "../../../lib/escapeHtml";
import { openPrintWindow } from "../openPrintWindow";

interface GradesTabProps {
  studentName: string;
  studentCode: string;
  studentNumber?: number | null;
  classroom?: DBClassroom | null;
  classroomName: string;
  homeroomTeacherNames?: string[];
  homeroomTeacherIds?: string[];
  schoolId?: string;
  activeTermStr: string;
  academicHead?: string | null;
  settingsList: any[];
  activeSettingId: number | null;
  onChangeSetting: (setting: any) => void;
  filteredGrades: DBGrade[];
  scoreSummary: ScoreSummary;
  gpaValue: string;
  gpaCredits: number;
  gpaPending: number;
  gpaNum: number;
  gpaColor: string;
  useCombinedActivity: boolean;
  getCombinedActivityResult: () => CombinedActivityResult | null;
  scoredActivitySubjects: DBSubject[];
  subjectsList: DBSubject[];
  midtermMax: number;
  finalMax: number;
  ranking: { school_rank: number | null; school_total: number; classroom_rank: number | null; classroom_total: number; pending_count: number } | null;
  onGradesReleased: () => void;
}

type PdfLanguage = "th" | "ms-rumi" | "ms-jawi";

  const REPORT_TEXT: Record<string, { th: string; rumi: string; jawi: string }> = {
    "ใบรายงานผลการเรียนรายบุคคล": {
      th: "ใบรายงานผลการเรียนรายบุคคล",
      rumi: "Laporan Natijah Peperiksaan Seseorang",
      jawi: "بورڠ لاڤوران نتيجة ڤڤريقسأن سسؤرڠ",
    },
    "ปีการศึกษา": { th: "ปีการศึกษา", rumi: "Tahun Pengajian", jawi: "تاهون ڤڠاجين" },
    "ภาคเรียนที่": { th: "ภาคเรียนที่", rumi: "Penggal", jawi: "ڤڠگل" },
    "ชื่อ - นามสกุล": { th: "ชื่อ - นามสกุล", rumi: "Nama Murid", jawi: "نام ڤلاجر" },
    "รหัสประจำตัว": { th: "รหัสประจำตัว", rumi: "No. ID", jawi: "نمبر اءي-دي" },
    "ชั้นเรียน": { th: "ชั้นเรียน", rumi: "Kelas", jawi: "كلس" },
    "ชั้น": { th: "ชั้น", rumi: "Kelas", jawi: "كلس" },
    "เลขที่": { th: "เลขที่", rumi: "No.", jawi: "نمبر" },
    "ลำดับ": { th: "ลำดับ", rumi: "Bil.", jawi: "بيلاڠن" },
    "หน่วยกิต": { th: "หน่วยกิต", rumi: "Jam Kredit", jawi: "جم كريديت" },
    "คะแนนเก็บ": { th: "คะแนนเก็บ", rumi: "Kerja Kursus", jawi: "مركة كڬياتن" },
    "คะแนนสอบ": { th: "คะแนนสอบ", rumi: "Peperiksaan", jawi: "مركة ڤڤريقسأن" },
    "คะแนนรวม": { th: "คะแนนรวม", rumi: "Jumlah Markah", jawi: "مركة سموا" },
    "เกรด": { th: "เกรด", rumi: "Gred", jawi: "ڬريد" },
    "ผ่าน": { th: "ผ่าน", rumi: "Lulus", jawi: "لولوس" },
    "รอคะแนน": { th: "รอคะแนน", rumi: "Belum Lengkap", jawi: "بلوم لڠکڤ" },
    "ไม่ผ่าน": { th: "ไม่ผ่าน", rumi: "Gagal", jawi: "ڬاڬل" },
    "คะแนนรวมทั้งหมด": { th: "คะแนนรวมทั้งหมด", rumi: "Jumlah Keseluruhan", jawi: "جومله كسولوروهن" },
    "คิดเป็นร้อยละ": { th: "คิดเป็นร้อยละ", rumi: "Peratusan", jawi: "ڤراتوسن" },
    "เกรดเฉลี่ย (GPA)": { th: "เกรดเฉลี่ย (GPA)", rumi: "Purata Gred (GPA)", jawi: "ڤوراتا ڬريد (GPA)" },
    "อันดับในห้องเรียน": { th: "อันดับในห้องเรียน", rumi: "Kedudukan Dalam Kelas", jawi: "كدودوقن دالم كلس" },
    "อันดับในโรงเรียน": { th: "อันดับในโรงเรียน", rumi: "Kedudukan Dalam Sekolah", jawi: "كدودوقن دالم سكوله" },
    "อันดับที่": { th: "อันดับที่", rumi: "Ke-", jawi: "ك-" },
    "ครูประจำชั้น": { th: "ครูประจำชั้น", rumi: "Guru Kelas", jawi: "ڬورو كلس" },
    "หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ": {
      th: "หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ",
      rumi: "Guru Penolong Kanan / Pengetua",
      jawi: "كتوابهاڬين ڤلاجران",
    },
    "รายงานผลการเรียน": { th: "รายงานผลการเรียน", rumi: "Laporan Natijah", jawi: "لاڤوران نتيجة" },
    "ผลการเรียน": { th: "ผลการเรียน", rumi: "Natijah", jawi: "نتيجة" },
    "ชื่อวิชาเรียน": { th: "ชื่อวิชาเรียน", rumi: "Nama Subjek", jawi: "نام ڤلاجران" },
    "ภาคเรียน": { th: "ภาคเรียน", rumi: "Penggal", jawi: "ڤڠگل" },
    "หน่วยกิตรวม": { th: "หน่วยกิตรวม", rumi: "Jumlah Jam Kredit", jawi: "جومله جم كريديت" },
    "วิชาที่รอคะแนน (ยังไม่รวมในยอด)": {
      th: "วิชาที่รอคะแนน (ยังไม่รวมในยอด)",
      rumi: "Subjek Belum Lengkap (tidak dikira)",
      jawi: "ڤلاجران بلوم لڠکڤ (تيدق دكيرا)",
    },
    "พิมพ์ / บันทึก PDF": { th: "พิมพ์ / บันทึก PDF", rumi: "Cetak / Simpan PDF", jawi: "چيتق / سيمڤن PDF" },
    "ขนาดตัวอักษร": { th: "ขนาดตัวอักษร", rumi: "Saiz Fon", jawi: "سايز فون" },
  };

function translate(key: string, language: PdfLanguage) {
  const entry = REPORT_TEXT[key];
  if (language === "ms-rumi") return entry?.rumi || key;
  if (language === "ms-jawi") return entry?.jawi || key;
  return entry?.th || key;
}

function getSubjectDisplayName(subject: DBSubject | undefined, fallbackName: string, language: PdfLanguage) {
  if (!subject) return fallbackName;
  if (language === "ms-jawi") return subject.name_jawi || subject.name;
  if (language === "ms-rumi") return subject.name_rumi || subject.name;
  return subject.name;
}

function ReleaseCountdownTimer({ targetDateStr, settingName, onReleased }: { targetDateStr: string | null; settingName: string; onReleased: () => void }) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; isExpired: boolean }>({
    days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false
  });
  const hasTriggeredRelease = useRef(false);

  useEffect(() => {
    if (!targetDateStr) return;

    const target = new Date(targetDateStr).getTime();

    const updateCountdown = () => {
      const now = new Date().getTime();
      const difference = target - now;

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        if (!hasTriggeredRelease.current) {
          hasTriggeredRelease.current = true;
          onReleased();
        }
      } else {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [targetDateStr, onReleased]);

  const formattedTargetDate = targetDateStr
    ? new Date(targetDateStr).toLocaleString("th-TH", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-card border border-status-warn/30 p-6 sm:p-10 shadow-sm">
      <div className="pointer-events-none absolute inset-0 bg-status-warn-soft" />

      <div className="relative z-10 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-status-warn-soft text-status-warn border border-status-warn/30">
          <Clock className="w-7 h-7 sm:w-8 sm:h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-warn-soft border border-status-warn/30">
            <span className="text-xs font-bold text-status-warn">เทอม {settingName}</span>
          </div>

          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-foreground px-2">
            ผลการเรียนยังไม่เปิดเผย
          </h2>

          <p className="text-sm text-muted-foreground max-w-md mx-auto px-2">
            {formattedTargetDate
              ? `ระบบจะเปิดเผยผลการเรียนในวันที่ ${formattedTargetDate}`
              : "ผู้ดูแลระบบกำลังเตรียมประกาศผลการเรียน"}
          </p>
        </div>

        {targetDateStr && !timeLeft.isExpired && (
          <div className="pt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-status-warn mb-3">
              เหลือเวลาอีก
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 max-w-lg mx-auto">
              {[
                { value: timeLeft.days, label: "วัน" },
                { value: timeLeft.hours, label: "ชั่วโมง" },
                { value: timeLeft.minutes, label: "นาที" },
                { value: timeLeft.seconds, label: "วินาที" }
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="bg-muted/60 rounded-xl p-3 sm:p-4 border border-border"
                >
                  <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-status-warn font-mono">
                    {String(item.value).padStart(2, "0")}
                  </div>
                  <div className="text-xs font-semibold text-muted-foreground mt-1">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Public school details, shared by every visit to this tab.
const cachedSchool = createRequestCache(5 * 60_000);

export default function GradesTab({
  studentName,
  studentCode,
  studentNumber,
  classroom,
  classroomName,
  homeroomTeacherNames = [],
  homeroomTeacherIds = [],
  schoolId,
  activeTermStr,
  academicHead,
  settingsList,
  activeSettingId,
  onChangeSetting,
  filteredGrades,
  scoreSummary,
  gpaValue,
  gpaCredits,
  gpaPending,
  gpaNum,
  gpaColor,
  useCombinedActivity,
  getCombinedActivityResult,
  scoredActivitySubjects,
  subjectsList,
  midtermMax,
  finalMax,
  ranking,
  onGradesReleased,
}: GradesTabProps) {
  const [pdfLanguage, setPdfLanguage] = useState<PdfLanguage>("th");
  const [school, setSchool] = useState<{ name?: string; name_en?: string; name_jawi?: string; logo_url?: string; logo_drive_file_id?: string } | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    const url = `/api/public/schools/${encodeURIComponent(schoolId)}`;
    cachedSchool(url, async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`school ${response.status}`);
      return response.json();
    })
      .then(setSchool)
      .catch(() => setSchool(null));
  }, [schoolId]);

  // Check release status for active setting
  const activeSetting = settingsList.find((s: any) => s.id === activeSettingId);
  const isManualReleased = activeSetting?.is_grade_released !== false;
  const releaseDateStr = activeSetting?.grade_release_date || null;

  let isGradeReleased = true;

  if (releaseDateStr && releaseDateStr.trim() !== "") {
    const targetTime = new Date(releaseDateStr).getTime();
    const now = new Date().getTime();
    isGradeReleased = now >= targetTime;
  } else {
    isGradeReleased = isManualReleased;
  }

  const orderedGrades = [...filteredGrades].sort((a, b) => {
    const aOrder = subjectsList.find(s => s.name?.trim().toLowerCase() === a.subject?.trim().toLowerCase() && s.setting_id === activeSettingId)?.sort_order ?? 999;
    const bOrder = subjectsList.find(s => s.name?.trim().toLowerCase() === b.subject?.trim().toLowerCase() && s.setting_id === activeSettingId)?.sort_order ?? 999;
    return aOrder - bOrder || a.subject.localeCompare(b.subject, "th");
  });

  // Totals include scored activities; GPA remains academic-only.
  const { total: totalEarnedScore, max: totalPossibleScore, graded: subjectCount, pending: pendingCount } = scoreSummary;
  const overallPercent = formatPercent(scoreSummary.percentage);
  const assess = (grade: DBGrade, subject: DBSubject | undefined) =>
    assessScore(grade, subject, { midterm: midtermMax, final: finalMax });

  // A rank built on missing scores is not final, so documents leave it out.
  const finalRanking = pendingCount === 0 && ranking?.school_rank != null ? ranking : null;

  const t = (key: string) => translate(key, pdfLanguage);

  const handleExportGrades = async () => {
    // โหลดไลบรารีเมื่อกดปุ่มเท่านั้น
    const XLSX = await import("xlsx").catch(() => null);
    if (!XLSX) {
      Swal.fire("ส่งออกไม่สำเร็จ", "ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง", "error");
      return;
    }
    const header = ["ลำดับ", "ชื่อวิชาเรียน", "หน่วยกิต", "คะแนนเก็บ", "คะแนนสอบ", "คะแนนรวม", "เกรด"].map(t);
    const rows = orderedGrades.map((grade, index) => {
      const subject = subjectsList.find(
        (item) =>
          item.name?.trim().toLowerCase() === grade.subject?.trim().toLowerCase() &&
          item.setting_id === activeSettingId,
      );
      const result = assess(grade, subject);
      const isActivity = subject?.subject_type === "activity";
      const activityResult = isActivity && useCombinedActivity && result.status !== "unscored" ? getCombinedActivityResult() : null;
      const gradeText = activityResult
        ? t(activityResult.label)
        : result.status === "pending"
        ? t("รอคะแนน")
        : result.status === "unscored"
        ? "—"
        : isActivity
        ? t(result.percent >= 50 ? "ผ่าน" : "ไม่ผ่าน")
        : getGradeInfo(result.percent).point;

      return [
        index + 1,
        getSubjectDisplayName(subject, grade.subject, pdfLanguage),
        isActivity ? "-" : Number(subject?.credit_hours) || 1,
        `${result.mid ?? "—"}`,
        `${result.fin ?? "—"}`,
        result.status === "graded" ? result.total : "—",
        gradeText,
      ];
    });

    const summaryRows = [
      [t("รายงานผลการเรียน")],
      [t("ชื่อ - นามสกุล"), studentName],
      [t("รหัสประจำตัว"), studentCode],
      [t("ชั้นเรียน"), classroom ? getClassroomName(classroom, pdfLanguage) : "-"],
      [t("เลขที่"), studentNumber ?? "-"],
      [t("ภาคเรียน"), activeTermStr],
      [t("เกรดเฉลี่ย (GPA)"), gpaValue],
      [t("หน่วยกิตรวม"), gpaCredits],
      [t("วิชาที่รอคะแนน (ยังไม่รวมในยอด)"), pendingCount],
      [t("คะแนนรวมทั้งหมด"), `${totalEarnedScore}/${totalPossibleScore}`],
      [t("คิดเป็นร้อยละ"), overallPercent],
      [t("อันดับในห้องเรียน"), finalRanking ? `${finalRanking.classroom_rank}` : "-"],
      [t("อันดับในโรงเรียน"), finalRanking ? `${finalRanking.school_rank}` : "-"],
      [],
    ];
    const worksheet = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.sheet_add_aoa(worksheet, [header, ...rows], { origin: "A15" });
    worksheet["!cols"] = [
      { wch: 30 }, { wch: 35 }, { wch: 14 }, { wch: 16 },
      { wch: 16 }, { wch: 16 }, { wch: 14 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, t("ผลการเรียน"));
    if (pdfLanguage === "ms-jawi") workbook.Workbook = { Views: [{ RTL: true }] };
    XLSX.writeFile(workbook, `ผลการเรียน_${studentCode}_${activeTermStr}.xlsx`);
  };

  const handlePrintTermReport = () => {
    const isJawi = pdfLanguage === "ms-jawi";
    const langDir = isJawi ? "rtl" : "ltr";
    const alignLeftOrRight = isJawi ? "right" : "left";

    const classroomDisplayName = classroom ? getClassroomName(classroom, pdfLanguage) : classroomName;
    const [termVal, yearVal] = activeTermStr.split("/");
    const subtitleText =
      termVal && yearVal
        ? `${t("ปีการศึกษา")} ${yearVal} ${t("ภาคเรียนที่")} ${termVal}`
        : activeTermStr;

    const subjectRowsHTML = orderedGrades
      .map((grade, idx) => {
        const subject = subjectsList.find(
          (item) =>
            item.name?.trim().toLowerCase() === grade.subject?.trim().toLowerCase() &&
            item.setting_id === activeSettingId
        );
        const isActivity = subject?.subject_type === "activity";
        const result = assess(grade, subject);
        const { mid, fin, status } = result;
        const total = status === "graded" ? result.total : null;
        const pct = result.percent;

        const midText = mid !== null ? mid : "—";
        const finText = fin !== null ? fin : "—";
        const totalText = total !== null ? total : "—";
        // Screen and Excel wait for the whole combined activity result, so the PDF does too.
        const combinedPending =
          isActivity && useCombinedActivity && status !== "unscored" && getCombinedActivityResult()?.pending;
        const gradeText =
          status === "pending" || combinedPending
            ? t("รอคะแนน")
            : total === null
            ? "—"
            : isActivity
            ? t(pct >= 50 ? "ผ่าน" : "ไม่ผ่าน")
            : getGradeInfo(pct).point;

        return `
          <tr>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${idx + 1}</td>
            <td dir="auto" style="padding:3.5px 8px;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:600;text-align:${alignLeftOrRight};">${escapeHtml(getSubjectDisplayName(subject, grade.subject, pdfLanguage))}</td>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${isActivity ? "-" : Number(subject?.credit_hours) || 1}</td>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${midText}</td>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));">${finText}</td>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:bold;">${totalText}</td>
            <td style="padding:3.5px 5px;text-align:center;border:1px solid #000;font-size:calc(12px * var(--fs));font-weight:800;color:${isActivity ? "#0f172a" : "#4f46e5"};">${escapeHtml(gradeText)}</td>
          </tr>
        `;
      })
      .join("");

    const schoolName =
      pdfLanguage === "ms-jawi"
        ? school?.name_jawi || school?.name || ""
        : pdfLanguage === "ms-rumi"
        ? school?.name_en || school?.name || ""
        : school?.name || "";
    const schoolLogoUrl = getSchoolLogoUrl(school?.logo_drive_file_id, school?.logo_url);
    const schoolLogo = schoolLogoUrl
      ? `<img class="logo" src="${escapeHtml(schoolLogoUrl)}" alt="" />`
      : "";
    const teacherName = homeroomTeacherNames.join(", ") || "-";
    const academicHeadSigImg = activeSettingId
      ? `<img src="/api/signatures/proxy?type=academic_head&id=${activeSettingId}" style="max-height:44px;max-width:130px;object-fit:contain;" onerror="this.style.visibility='hidden'" />`
      : "";
    const homeroomTeacherSigImg =
      homeroomTeacherIds && homeroomTeacherIds.length === 1 && activeSettingId
        ? `<img src="/api/signatures/proxy?type=teacher&id=${encodeURIComponent(homeroomTeacherIds[0])}&settingId=${activeSettingId}" style="max-height:44px;max-width:130px;object-fit:contain;" onerror="this.style.visibility='hidden'" />`
        : "";

    const subjectColTitle = t("ชื่อวิชาเรียน");

    const win = openPrintWindow();
    if (!win) return;

    win.document.write(`
      <!DOCTYPE html>
      <html dir="${langDir}" lang="${isJawi ? "ms-Arab" : pdfLanguage}">
      <head>
        <title>${escapeHtml(t("ใบรายงานผลการเรียนรายบุคคล"))} - ${escapeHtml(studentName)}</title>
        <meta charset="utf-8" />
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&family=Sarabun:wght@400;600;700&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: ${isJawi ? "'Noto Naskh Arabic'" : "Sarabun"}, sans-serif;
            margin: 5mm;
            background: #eee;
            color: #111;
            direction: ${langDir};
            text-align: ${alignLeftOrRight};
          }
          .toolbar {
            position: fixed;
            top: 12px;
            ${isJawi ? "left: 12px;" : "right: 12px;"}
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
            min-height: 297mm;
            margin: 10px auto;
            background: #fff;
            padding: 10mm 15mm;
            transform-origin: top center;
            border: 0;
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
          thead { display: table-header-group; }
          tr, .summary, .closing { page-break-inside: avoid; break-inside: avoid; }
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
          @page {
            size: A4 portrait;
            margin: 10mm 15mm;
          }
          @media print {
            body {
              background: #fff !important;
              margin: 0 !important;
              padding: 0 !important;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .toolbar { display: none !important; }
            .report-card {
              margin: 0 !important;
              padding: 0 !important;
              width: auto !important;
              min-height: 0 !important;
              box-shadow: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <div class="fs-controls">
            <span>${escapeHtml(t("ขนาดตัวอักษร"))}</span>
            <button type="button" class="fs-btn" id="fs-dec">A−</button>
            <span class="fs-val" id="fs-val">100%</span>
            <button type="button" class="fs-btn" id="fs-inc">A+</button>
          </div>
          <button type="button" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
            ${escapeHtml(t("พิมพ์ / บันทึก PDF"))}
          </button>
        </div>

        <div class="report-card">
          <div class="header">
            ${schoolLogo}
            ${schoolName ? `<div class="school">${escapeHtml(schoolName)}</div>` : ""}
            <h1>${escapeHtml(t("ใบรายงานผลการเรียนรายบุคคล"))}</h1>
            <h2>${escapeHtml(subtitleText)}</h2>
          </div>

          <div class="student-info">
            <div class="info-row"><span>${escapeHtml(t("ชื่อ - นามสกุล"))}:</span> <b>${escapeHtml(studentName)}</b></div>
            <div class="info-row"><span>${escapeHtml(t("รหัสประจำตัว"))}:</span> <b style="font-family:monospace;color:#4f46e5;">${escapeHtml(studentCode)}</b></div>
            <div class="info-row"><span>${escapeHtml(t("ชั้นเรียน"))}:</span> <b>${escapeHtml(t("ชั้น"))} ${escapeHtml(classroomDisplayName)}</b></div>
            <div class="info-row"><span>${escapeHtml(t("เลขที่"))}:</span> <b>${escapeHtml(studentNumber || "-")}</b></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:40px;">${escapeHtml(t("ลำดับ"))}</th>
                <th style="text-align:${alignLeftOrRight};">${escapeHtml(subjectColTitle)}</th>
                <th style="width:70px;">${escapeHtml(t("หน่วยกิต"))}</th>
                <th style="width:80px;">${escapeHtml(t("คะแนนเก็บ"))}</th>
                <th style="width:80px;">${escapeHtml(t("คะแนนสอบ"))}</th>
                <th style="width:80px;">${escapeHtml(t("คะแนนรวม"))}</th>
                <th style="width:70px;">${escapeHtml(t("เกรด"))}</th>
              </tr>
            </thead>
            <tbody>
              ${subjectRowsHTML}
            </tbody>
          </table>

          <div class="closing">
          <div class="summary">
            <div><strong>${escapeHtml(t("คะแนนรวมทั้งหมด"))}:</strong> ${totalEarnedScore} / ${totalPossibleScore}</div>
            <div><strong>${escapeHtml(t("คิดเป็นร้อยละ"))}:</strong> <span style="color:#2563eb;">${overallPercent}</span></div>
            <div><strong>${escapeHtml(t("เกรดเฉลี่ย (GPA)"))}:</strong> <span style="color:#059669;">${escapeHtml(gpaValue)}</span></div>
            <div><strong>${escapeHtml(t("อันดับในห้องเรียน"))}:</strong> ${finalRanking ? `${escapeHtml(t("อันดับที่"))} ${finalRanking.classroom_rank}` : "-"}</div>
            <div><strong>${escapeHtml(t("อันดับในโรงเรียน"))}:</strong> ${finalRanking ? `${escapeHtml(t("อันดับที่"))} ${finalRanking.school_rank}` : "-"}
            ${pendingCount > 0 ? `<div><strong>${escapeHtml(t("รอคะแนน"))}:</strong> ${pendingCount}</div>` : ""}</div>
          </div>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-slot">${homeroomTeacherSigImg}</div>
              <div class="sig-line"></div>
              <div><b>( ${escapeHtml(teacherName)} )</b></div>
              <div class="sig-role">${escapeHtml(t("ครูประจำชั้น"))}</div>
            </div>
            <div class="sig-box">
              <div class="sig-slot">${academicHeadSigImg}</div>
              <div class="sig-line"></div>
              <div><b>( ${escapeHtml(academicHead || "........................................................")} )</b></div>
              <div class="sig-role">${escapeHtml(t("หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ"))}</div>
            </div>
          </div>
          </div>
        </div>

        <script>
          (function() {
            var scale = 1;
            var MIN = 0.7, MAX = 1.6, STEP = 0.1;
            function apply() {
              document.documentElement.style.setProperty('--fs', scale);
              var valEl = document.getElementById('fs-val');
              if (valEl) valEl.textContent = Math.round(scale * 100) + '%';
            }
            var decBtn = document.getElementById('fs-dec');
            var incBtn = document.getElementById('fs-inc');
            if (decBtn) decBtn.onclick = function() { scale = Math.max(MIN, +(scale - STEP).toFixed(1)); apply(); };
            if (incBtn) incBtn.onclick = function() { scale = Math.min(MAX, +(scale + STEP).toFixed(1)); apply(); };
            apply();
          })();
        </script>
      </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ── Header & Toolbar ── */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-foreground">ผลการเรียน</h2>
              <p className="text-xs text-muted-foreground">รายงานคะแนนและเกรดเฉลี่ยรายภาคเรียน</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="เลือกภาคเรียน"
              className="ui-input !w-auto !py-2 !text-xs sm:!text-sm font-semibold text-foreground"
              value={activeSettingId || ""}
              onChange={(e) => {
                const s = settingsList.find((x: any) => String(x.id) === e.target.value);
                if (s) onChangeSetting(s);
              }}
            >
              {settingsList.map((s) => (
                <option key={s.id} value={s.id}>
                  ปี {s.academic_year} เทอม {s.term}{s.is_active ? " · ปัจจุบัน" : ""}
                </option>
              ))}
            </select>

            {isGradeReleased && filteredGrades.length > 0 && (
              <>
                <select
                  aria-label="ภาษาของเอกสาร"
                  value={pdfLanguage}
                  onChange={(event) => setPdfLanguage(event.target.value as PdfLanguage)}
                  className="ui-input !w-auto !py-2 !text-xs sm:!text-sm font-semibold text-foreground"
                >
                  <option value="th">เอกสาร: ไทย</option>
                  <option value="ms-rumi">เอกสาร: Melayu (Rumi)</option>
                  <option value="ms-jawi">เอกสาร: Melayu (Jawi)</option>
                </select>

                <button
                  type="button"
                  onClick={handlePrintTermReport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs sm:text-sm shadow-xs hover:opacity-95 transition-opacity"
                >
                  <FileText className="h-4 w-4" />
                  รายงานรายเทอม
                </button>

                <button
                  type="button"
                  onClick={handleExportGrades}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-muted hover:bg-muted/80 text-foreground border border-border font-semibold text-xs sm:text-sm transition-colors"
                >
                  <Download className="h-4 w-4 text-primary" />
                  Excel
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {!isGradeReleased ? (
        <ReleaseCountdownTimer targetDateStr={releaseDateStr} settingName={activeTermStr} onReleased={onGradesReleased} />
      ) : (
        <>
          {filteredGrades.length === 0 ? (
            <div className="ui-card p-10 sm:p-14 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center">
                <BarChart3 className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-bold text-foreground mb-1">ยังไม่มีผลการเรียน</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                ระบบยังไม่มีข้อมูลคะแนนสำหรับเทอมนี้ กรุณารอคุณครูบันทึกคะแนนเข้าสู่ระบบ
              </p>
            </div>
          ) : (
            <>
              {/* Status Notice */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-status-ok/30 bg-status-ok-soft px-4 py-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-status-ok shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-status-ok">
                      คะแนนรวมและอันดับ รวมรายวิชากิจกรรมที่มีการเก็บคะแนนแล้ว
                    </p>
                    <p className="text-[11px] text-status-ok mt-0.5">
                      เกรดเฉลี่ย (GPA) คำนวณจากรายวิชาการเท่านั้น
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex shrink-0 rounded-full bg-status-ok-soft px-3 py-1 text-xs font-bold text-status-ok">
                  รวมแล้ว
                </span>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* GPA Card */}
                <div className="ui-card p-5 sm:p-6 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-primary/70" />
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      {!Number.isNaN(gpaNum) && <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                          gpaNum >= 3.5
                            ? "bg-status-ok-soft text-status-ok border-status-ok/30"
                            : gpaNum >= 2.5
                            ? "bg-primary/10 text-primary border-primary/30"
                            : gpaNum >= 1.5
                            ? "bg-status-warn-soft text-status-warn border-status-warn/30"
                            : "bg-status-danger-soft text-status-danger border-status-danger/30"
                        }`}
                      >
                        {gpaNum >= 3.5 ? (
                          <>
                            <Star className="w-3.5 h-3.5" /> ดีเยี่ยม
                          </>
                        ) : gpaNum >= 2.5 ? (
                          <>
                            <Sparkles className="w-3.5 h-3.5" /> ดี
                          </>
                        ) : gpaNum >= 1.5 ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> ผ่าน
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" /> ปรับปรุง
                          </>
                        )}
                      </span>}
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">เกรดเฉลี่ย (GPA)</div>
                      <div className="flex items-baseline gap-1.5">
                        <span className={`text-4xl sm:text-5xl font-extrabold ${gpaColor}`}>{gpaValue}</span>
                        <span className="text-base font-semibold text-subtle-foreground">/ 4.00</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                      <span className="text-muted-foreground font-medium">หน่วยกิตรวม</span>
                      <span className="font-bold text-foreground">{gpaCredits} หน่วยกิต</span>
                    </div>
                    {gpaPending > 0 && (
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Clock className="w-3.5 h-3.5 shrink-0" /> ยังไม่รวม {gpaPending} วิชาที่รอคะแนน
                      </p>
                    )}
                  </div>
                </div>

                {/* Average Score Card */}
                <div className="ui-card p-5 sm:p-6 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-muted text-muted-foreground flex items-center justify-center">
                        <BarChart3 className="w-5 h-5" />
                      </div>
                      <div className="text-3xl sm:text-4xl font-extrabold text-primary">
                        {overallPercent}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-2">คะแนนเฉลี่ยรวม</div>
                      <div role="progressbar"
                        aria-label="คะแนนเฉลี่ยรวม"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(Math.min(100, scoreSummary.percentage ?? 0))}
                        aria-valuetext={formatPercent(scoreSummary.percentage ?? 0)}
                        className="h-2.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-700"
                          style={{ width: `${Math.min(100, scoreSummary.percentage ?? 0)}%` }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2.5">
                        คำนวณจาก {subjectCount} รายวิชา ({totalEarnedScore}/{totalPossibleScore} คะแนน)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ranking Card */}
                {activeSetting?.is_ranking_released === true && ranking ? (
                  <div className="ui-card p-5 sm:p-6 relative overflow-hidden md:col-span-2 lg:col-span-1">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-status-warn" />
                    <div className="space-y-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-status-warn-soft text-status-warn flex items-center justify-center">
                          <Award className="w-5 h-5" />
                        </div>
                        <div className="text-xs font-semibold text-muted-foreground">อันดับผลการเรียน</div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-muted/60 border border-border p-3">
                          <div className="text-xs text-muted-foreground font-medium">ในห้องเรียน</div>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                              {ranking.classroom_rank ?? "—"}
                            </span>
                            <span className="text-xs font-semibold text-subtle-foreground">
                              /{ranking.classroom_total}
                            </span>
                          </div>
                        </div>
                        <div className="rounded-xl bg-muted/60 border border-border p-3">
                          <div className="text-xs text-muted-foreground font-medium">ในโรงเรียน</div>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                              {ranking.school_rank ?? "—"}
                            </span>
                            <span className="text-xs font-semibold text-subtle-foreground">
                              /{ranking.school_total}
                            </span>
                          </div>
                        </div>
                      </div>
                      {ranking.school_rank === null && (
                        <p className="text-xs text-muted-foreground">
                          {ranking.pending_count > 0 ? `ยังไม่จัดอันดับ เพราะคะแนนยังไม่ครบ ${ranking.pending_count} วิชา` : "ยังไม่จัดอันดับ"}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="ui-card border-dashed p-5 sm:p-6 flex items-center justify-center md:col-span-2 lg:col-span-1">
                    <div className="text-center space-y-2">
                      <div className="w-11 h-11 mx-auto rounded-xl bg-muted text-muted-foreground flex items-center justify-center">
                        <Award className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-semibold text-muted-foreground">อันดับยังไม่เปิดเผย</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Combined Activity Result */}
              {useCombinedActivity &&
                (() => {
                  const combined = getCombinedActivityResult();
                  if (!combined) return null;
                  return (
                    <div
                      className={`rounded-2xl p-4 sm:p-5 border ${
                        combined.pending
                          ? "bg-card border-border"
                          : combined.pass
                          ? "bg-status-ok-soft border-status-ok/30"
                          : "bg-status-danger-soft border-status-danger/30"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border flex items-center justify-center shrink-0 ${combined.color}`}
                        >
                          <span className="text-base sm:text-lg font-extrabold">{combined.label}</span>
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h4 className="text-sm sm:text-base font-bold text-foreground">ผลกิจกรรมรวม</h4>
                            {!combined.pending && <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                combined.pass
                                  ? "bg-status-ok-soft text-status-ok"
                                  : "bg-status-danger-soft text-status-danger"
                              }`}
                            >
                              {combined.totalScore} / {combined.totalMax} ({formatPercent(combined.percent)})
                            </span>}
                          </div>

                          <div role="progressbar"
                            aria-label="คะแนนกิจกรรมรวม"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(Math.min(100, combined.percent))}
                            aria-valuetext={formatPercent(combined.percent)}
                            className="h-2 rounded-full bg-card border border-border overflow-hidden">
                            <div
                              className={`h-full ${combined.bar} transition-all duration-700`}
                              style={{ width: `${Math.min(100, combined.percent)}%` }}
                            />
                          </div>

                          <div className="text-[11px] text-muted-foreground truncate">
                            รวมจาก: {scoredActivitySubjects.map((s) => s.name).join(", ")}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* Subjects List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-base font-bold text-foreground">รายวิชาทั้งหมด</h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
                    {filteredGrades.length} วิชา
                  </span>
                </div>

                <ul className="ui-card divide-y divide-border overflow-hidden">
                  {orderedGrades.map((grade) => {
                    const subject = subjectsList.find(
                      (s) =>
                        s.name?.trim().toLowerCase() === grade.subject?.trim().toLowerCase() &&
                        s.setting_id === activeSettingId
                    );
                    const { status, mid, fin, midMax: mMax, finMax: fMax, total: totalScore, percent } = assess(grade, subject);
                    const isGraded = status === "graded";
                    const isActivity = subject?.subject_type === "activity";
                    const isCombined = isActivity && subject?.score_display_mode === "combined";
                    const combinedActResult =
                      isActivity && useCombinedActivity && status !== "unscored" ? getCombinedActivityResult() : null;
                    const waitingLabel = status === "pending" ? "รอคะแนน" : "—";
                    const info = !isGraded && !combinedActResult
                      ? { letter: waitingLabel, point: "—", ...PENDING_STYLE }
                      : isActivity
                      ? combinedActResult
                        ? {
                            letter: combinedActResult.label,
                            point: combinedActResult.label,
                            color: combinedActResult.color,
                            bar: combinedActResult.bar,
                          }
                        : percent >= 50
                        ? {
                            letter: "ผ่าน",
                            point: "ผ่าน",
                            color: "bg-status-ok-soft text-status-ok border-status-ok/30",
                            bar: "bg-status-ok",
                          }
                        : {
                            letter: "ไม่ผ่าน",
                            point: "ไม่ผ่าน",
                            color: "bg-status-danger-soft text-status-danger border-status-danger/30",
                            bar: "bg-status-danger",
                          }
                      : getGradeInfo(percent);

                    const creditText = isActivity ? "กิจกรรม" : `${Number(subject?.credit_hours) || 1} หน่วยกิต`;
                    const scoreText =
                      status === "unscored"
                        ? "ไม่เก็บคะแนน"
                        : isCombined
                        ? null
                        : `เก็บ ${mid ?? "—"}/${mMax} · สอบ ${fin ?? "—"}/${fMax}`;

                    return (
                      <SubjectRow
                        key={grade.id}
                        name={grade.subject}
                        meta={[creditText, scoreText].filter(Boolean).join(" · ")}
                        score={isGraded ? totalScore : "—"}
                        max={mMax + fMax}
                        percent={isGraded ? formatPercent(percent) : null}
                        grade={isActivity ? info.letter : String(info.point)}
                        gradeDetail={!isActivity && isGraded ? info.letter : !isActivity && status === "pending" ? info.letter : null}
                        color={info.color}
                      />
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
