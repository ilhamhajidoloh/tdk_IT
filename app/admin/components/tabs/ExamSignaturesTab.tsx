"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, FileText } from "lucide-react";
import SectionHeader from "../SectionHeader";
import { Button, SegmentedControl } from "../ui";
import { getClassroomName } from "@/app/lib/classroom";
import type { DBClassroom, DBStudent, DBSubject, SystemSetting } from "../types";

type Language = "th" | "ms-rumi" | "ms-jawi";

const COPY = {
  th: {
    title: "ใบเซ็นชื่อเข้าห้องสอบ", subtitle: "พิมพ์รายชื่อสำหรับให้นักเรียนลงลายมือชื่อก่อนเข้าสอบ",
    term: "ปีการศึกษา / ภาคเรียน", room: "ห้องเรียน", allRooms: "ทุกห้องเรียน", school: "ชื่อโรงเรียน",
    subjects: "เลือกวิชา", selectAll: "เลือกทั้งหมด", clearSelection: "ล้างการเลือก", noSubjects: "ไม่พบรายวิชาในเทอมนี้", date: "วันที่สอบ", print: "เปิดเอกสารเพื่อพิมพ์", loading: "กำลังโหลดข้อมูล...",
    no: "ลำดับ", id: "รหัสนักเรียน", name: "ชื่อ - สกุล", coursework: "คะแนนเก็บ", examScore: "สอบ", scoreTotal: "รวม", signature: "ลายมือชื่อ", total: "รวม",
    students: "คน", examSheet: "ใบเซ็นชื่อเข้าห้องสอบ", class: "ชั้นเรียน", examName: "วิชา / การสอบ", invigilator: "ครูผู้คุมสอบ", teacher: "ครูผู้สอน",
    examDate: "วันที่สอบ", printPdf: "พิมพ์ / บันทึก PDF", fontSize: "ขนาดตัวอักษร", noStudents: "ไม่พบรายชื่อนักเรียนในห้องนี้",
  },
  "ms-rumi": {
    title: "Borang Tandatangan Bilik Peperiksaan", subtitle: "Cetak senarai untuk pelajar menandatangani sebelum memasuki bilik peperiksaan",
    term: "Tahun Akademik / Penggal", room: "Kelas", allRooms: "Semua Kelas", school: "Nama Sekolah",
    subjects: "Pilih Subjek", selectAll: "Pilih Semua", clearSelection: "Kosongkan Pilihan", noSubjects: "Tiada subjek dalam penggal ini", date: "Tarikh Peperiksaan", print: "Buka dokumen untuk cetakan", loading: "Memuatkan data...",
    no: "Bil.", id: "ID Pelajar", name: "Nama Penuh", coursework: "Markah Kursus", examScore: "Peperiksaan", scoreTotal: "Jumlah", signature: "Tandatangan", total: "Jumlah",
    students: "orang", examSheet: "Borang Tandatangan Bilik Peperiksaan", class: "Kelas", examName: "Subjek / Peperiksaan", invigilator: "Guru Pengawas", teacher: "Guru Pengajar",
    examDate: "Tarikh", printPdf: "Cetak / Simpan PDF", fontSize: "Saiz Fon", noStudents: "Tiada pelajar dalam kelas ini",
  },
  "ms-jawi": {
    title: "بورڠ تندا تاڠن بيليق ڤڤريقساءن", subtitle: "چتق سناراي اونتوق ڤلاجر مننداتڠاني سبلوم ماسوق بيليق ڤڤريقساءن",
    term: "تاهون اكدميک / ڤڠݢل", room: "کلس", allRooms: "سموا کلس", school: "نام سکوله",
    subjects: "ڤيليه ڤلاجران", selectAll: "ڤيليه سموا", clearSelection: "کوسوڠکن ڤيليهن", noSubjects: "تياد ڤلاجران دالم ڤڠݢل اين", date: "تاريخ ڤڤريقساءن", print: "بوک دوکومن اونتوق چتق", loading: "ممواݢ داتا...",
    no: "بيل.", id: "ايدي ڤلاجر", name: "نام ڤنوه", coursework: "مركة كڬياتن", examScore: "مركة ففريقسأن", scoreTotal: "مركة سموا", signature: "تندا تاڠن", total: "جومله",
    students: "اورڠ", examSheet: "بورڠ تندا تاڠن بيليق ڤڤريقساءن", class: "کلس", examName: "ڤلاجران / ڤڤريقساءن", invigilator: "ݢورو ڤڠاوس", teacher: "ݢورو ڤڠاجر",
    examDate: "تاريخ", printPdf: "چتق / سيمڤن PDF", fontSize: "ساءيز فون", noStudents: "تياد ڤلاجر دالم کلس اين",
  },
} as const;

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char] || char);
}

function buildDocumentCss(language: Language) {
  return `:root{--font-scale:1}*{box-sizing:border-box}body{font-family:${language === "ms-jawi" ? "Amiri" : "Sarabun"},sans-serif;color:#111827;margin:0;background:#f1f5f9}.toolbar{position:fixed;top:16px;right:16px;z-index:2;display:flex;gap:8px;align-items:center}.font-controls{display:flex;align-items:center;gap:7px;background:#fff;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;font-weight:700}.font-controls button{padding:3px 8px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1}.font-controls input{width:90px;accent-color:#4f46e5}button{background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer}.page{width:210mm;min-height:297mm;margin:12px auto;background:#fff;padding:18mm 15mm;page-break-after:always}h1{text-align:center;font-size:calc(18px * var(--font-scale));margin:0 0 4px;min-height:24px}h2{text-align:center;font-size:calc(22px * var(--font-scale));margin:0 0 12px}.details{display:flex;flex-wrap:wrap;gap:8px 24px;border-top:1px solid #94a3b8;border-bottom:1px solid #94a3b8;padding:9px 0;margin-bottom:14px;font-size:calc(14px * var(--font-scale))}.details span{min-width:30%}table{border-collapse:collapse;width:100%;font-size:calc(12px * var(--font-scale))}th,td{border:1px solid #475569;padding:calc(7px * var(--font-scale)) calc(5px * var(--font-scale));vertical-align:middle}th{background:#e2e8f0;text-align:center;font-weight:700}td:first-child{width:6%;text-align:center}td:nth-child(2){width:13%;text-align:center}.name{width:29%}.score{width:9%;height:calc(38px * var(--font-scale));text-align:center}.signature{height:calc(38px * var(--font-scale));width:25%}.empty{text-align:center;color:#64748b;padding:20px}.total{text-align:${language === "ms-jawi" ? "left" : "right"};font-weight:700;margin-top:10px;font-size:calc(14px * var(--font-scale))}.signatures{display:flex;justify-content:space-between;gap:32px;margin-top:42px;font-size:calc(14px * var(--font-scale))}.signatures div{flex:1;white-space:nowrap}@media print{body{background:#fff}.toolbar{display:none}.page{margin:0;box-shadow:none;page-break-after:always}@page{size:A4 portrait;margin:0}}`;
}

export default function ExamSignaturesTab({ settingsList, token, schoolId }: {
  settingsList: SystemSetting[];
  token: string | null;
  schoolId: string;
}) {
  const [language, setLanguage] = useState<Language>("th");
  // Native <select> values are strings. Keep the selected term as a string too,
  // otherwise some browsers can retain the previously selected numeric option.
  const [settingId, setSettingId] = useState("");
  const [classroomId, setClassroomId] = useState("all");
  const [classrooms, setClassrooms] = useState<DBClassroom[]>([]);
  const [students, setStudents] = useState<DBStudent[]>([]);
  const [subjects, setSubjects] = useState<DBSubject[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [schoolNames, setSchoolNames] = useState({ th: "", rumi: "", jawi: "" });
  const [examDate, setExamDate] = useState("");
  const [loading, setLoading] = useState(false);
  const text = COPY[language];
  const direction = language === "ms-jawi" ? "rtl" : "ltr";

  const defaultSetting = settingsList.find((setting) => setting.is_active) ?? settingsList[0];
  const activeSettingId = settingId || (defaultSetting?.id ? String(defaultSetting.id) : "");

  useEffect(() => {
    if (!activeSettingId || !token) return;
    const controller = new AbortController();
    const schoolQuery = schoolId && schoolId !== "main" ? `&schoolId=${encodeURIComponent(schoolId)}&school_id=${encodeURIComponent(schoolId)}` : "";
    const request = Promise.all([
      fetch(`/api/classrooms?settingId=${activeSettingId}${schoolQuery}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }),
      fetch(`/api/students?settingId=${activeSettingId}${schoolQuery}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }),
      fetch(`/api/subjects?settingId=${activeSettingId}${schoolQuery}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }),
      fetch(`/api/public/schools/${encodeURIComponent(schoolId)}`, { signal: controller.signal }),
    ])
      .then(async ([classroomResponse, studentResponse, subjectResponse, schoolResponse]) => {
        const [nextClassrooms, nextStudents, nextSubjects, school] = await Promise.all([
          classroomResponse.ok ? classroomResponse.json() : [],
          studentResponse.ok ? studentResponse.json() : [],
          subjectResponse.ok ? subjectResponse.json() : [],
          schoolResponse.ok ? schoolResponse.json() : null,
        ]);
        setClassrooms(nextClassrooms);
        setStudents(nextStudents);
        setSubjects(nextSubjects);
        setSelectedSubjectIds((previous) => previous.filter((id) => nextSubjects.some((subject: DBSubject) => subject.id === id)));
        setSchoolNames({ th: school?.name || "", rumi: school?.name_en || school?.name || "", jawi: school?.name_jawi || school?.name || "" });
      })
      .catch((error: unknown) => { if ((error as { name?: string }).name !== "AbortError") console.error("Unable to load exam signature data", error); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void Promise.resolve().then(() => { if (!controller.signal.aborted) setLoading(true); });
    void request;
    return () => controller.abort();
  }, [activeSettingId, token, schoolId]);

  const selectedClassrooms = useMemo(
    () => classroomId === "all" ? classrooms : classrooms.filter((classroom) => classroom.id === classroomId),
    [classroomId, classrooms],
  );

  // ดึงเฉพาะรายวิชาที่มีการเก็บคะแนน และมีการสอนในชั้นเรียนที่เลือก
  // โดยวิชาที่สอนในชั้นเรียนนั้นแต่ไม่เก็บคะแนน (อยู่ใน score_disabled_classroom_ids) จะไม่ถูกดึงมาแสดง
  const availableSubjects = useMemo(() => {
    return subjects.filter((subject) => {
      // 1. ต้องเป็นรายวิชาที่มีการเก็บคะแนน (คะแนนเต็มรวม > 0)
      const totalMaxScore = (Number(subject.midterm_max_score) || 0) + (Number(subject.final_max_score) || 0);
      if (totalMaxScore <= 0) return false;

      // 2. ตรวจสอบห้องเรียนที่สอนและเปิดให้เก็บคะแนน
      const assignedClassroomIds = subject.classroom_ids || [];
      const disabledClassroomIds = subject.score_disabled_classroom_ids || [];
      const scoreEnabledClassroomIds = assignedClassroomIds.filter(
        (id) => !disabledClassroomIds.includes(id)
      );

      if (scoreEnabledClassroomIds.length === 0) return false;

      // 3. กรองตามห้องเรียนที่เลือก
      if (classroomId === "all") {
        return classrooms.some((c) => scoreEnabledClassroomIds.includes(c.id));
      }

      return scoreEnabledClassroomIds.includes(classroomId);
    });
  }, [subjects, classroomId, classrooms]);

  useEffect(() => {
    setSelectedSubjectIds((previous) =>
      previous.filter((id) => availableSubjects.some((subject) => subject.id === id))
    );
  }, [availableSubjects]);

  const selectedSubjects = useMemo(
    () => availableSubjects.filter((subject) => selectedSubjectIds.includes(subject.id)),
    [availableSubjects, selectedSubjectIds],
  );

  const getSubjectName = (subject: DBSubject) => {
    if (language === "th") return subject.name_thai?.trim() || subject.name;
    if (language === "ms-rumi") return subject.name_rumi?.trim() || subject.name;
    return subject.name_jawi?.trim() || subject.name;
  };

  const schoolName = language === "th" ? schoolNames.th : language === "ms-rumi" ? schoolNames.rumi : schoolNames.jawi;

  const handleSettingChange = (value: string) => {
    if (!value) return;
    // Clear term-specific choices before loading the new term's records.
    setSettingId(value);
    setClassroomId("all");
    setSelectedSubjectIds([]);
  };

  const pagePairs = useMemo(() => {
    return selectedSubjects.flatMap((subject) => {
      const assignedClassroomIds = subject.classroom_ids || [];
      const disabledClassroomIds = subject.score_disabled_classroom_ids || [];
      return selectedClassrooms
        .filter(
          (classroom) =>
            assignedClassroomIds.includes(classroom.id) &&
            !disabledClassroomIds.includes(classroom.id)
        )
        .map((classroom) => ({ subject, classroom }));
    });
  }, [selectedSubjects, selectedClassrooms]);

  const renderPage = (subject: DBSubject, classroom: DBClassroom) => {
    const roomStudents = students
      .filter(
        (student) =>
          student.classroom_id === classroom.id &&
          student.status !== "graduated" &&
          student.status !== "resigned"
      )
      .sort(
        (a, b) =>
          (a.student_number ?? Number.MAX_SAFE_INTEGER) -
            (b.student_number ?? Number.MAX_SAFE_INTEGER) ||
          a.name.localeCompare(b.name, "th")
      );
    const rows =
      roomStudents
        .map(
          (student, index) => `<tr>
            <td>${escapeHtml(student.student_number ?? index + 1)}</td><td>${escapeHtml(student.student_id)}</td>
            <td class="name">${escapeHtml(student.name)}</td><td class="score"></td><td class="score"></td><td class="score"></td><td class="signature"></td></tr>`
        )
        .join("") ||
      `<tr><td colspan="7" class="empty">${text.noStudents}</td></tr>`;

    return `<section class="page" dir="${direction}">
      <h1>${escapeHtml(schoolName || " ")}</h1><h2>${text.examSheet}</h2>
      <div class="details"><span><b>${text.class}:</b> ${escapeHtml(getClassroomName(classroom, language))}</span>
        <span><b>${text.examName}:</b> ${escapeHtml(getSubjectName(subject))}</span><span><b>${text.examDate}:</b> ${escapeHtml(examDate || "-")}</span></div>
      <table><thead><tr><th>${text.no}</th><th>${text.id}</th><th>${text.name}</th><th>${text.coursework}</th><th>${text.examScore}</th><th>${text.scoreTotal}</th><th>${text.signature}</th></tr></thead>
      <tbody>${rows}</tbody></table><p class="total">${text.total}: ${roomStudents.length} ${text.students}</p>
      <div class="signatures"><div>${text.invigilator} ................................................</div><div>${text.teacher} ................................................</div></div></section>`;
  };

  const previewHtml = useMemo(() => {
    if (pagePairs.length === 0) return "";
    const first = pagePairs[0];
    const firstPage = renderPage(first.subject, first.classroom);
    const css = buildDocumentCss(language);
    return `<!doctype html><html lang="${language === "th" ? "th" : "ms"}" dir="${direction}"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet"><style>${css}body{background:#fff;padding:0}.page{margin:0;box-shadow:none;min-height:auto;width:100%;padding:12mm 10mm}</style></head><body>${firstPage}</body></html>`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagePairs, language, direction, schoolName, examDate, students, text]);

  const printDocument = () => {
    if (pagePairs.length === 0) return;
    const pages = pagePairs.map(({ subject, classroom }) => renderPage(subject, classroom)).join("");
    if (!pages) return;
    const win = window.open("", "_blank");
    if (!win) return;
    const css = buildDocumentCss(language);
    win.document.write(`<!doctype html><html lang="${language === "th" ? "th" : "ms"}" dir="${direction}"><head><meta charset="utf-8"><title>${text.examSheet}</title>
      <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
      <style>${css}</style></head><body><div class="toolbar"><div class="font-controls"><span>${text.fontSize}</span><button onclick="changeFont(-10)">A−</button><input id="font-slider" type="range" min="70" max="140" value="100" oninput="setFont(this.value)"><button onclick="changeFont(10)">A+</button><span id="font-value">100%</span></div><button onclick="window.print()">${text.printPdf}</button></div>${pages}<script>function setFont(value){document.documentElement.style.setProperty('--font-scale',value/100);document.getElementById('font-slider').value=value;document.getElementById('font-value').textContent=value+'%'}function changeFont(delta){var slider=document.getElementById('font-slider');setFont(Math.max(70,Math.min(140,Number(slider.value)+delta)))}</script></body></html>`);
    win.document.close();
  };

  return (
    <div className="p-4 sm:p-6 space-y-5" dir={direction}>
      <SectionHeader icon="M9 12l2 2 4-4" color="indigo" title={text.title} subtitle={text.subtitle}>
        <Button
          variant="primary"
          icon={<Printer className="w-4 h-4" />}
          onClick={printDocument}
          disabled={loading || selectedClassrooms.length === 0 || selectedSubjects.length === 0}
        >
          {text.print}
        </Button>
      </SectionHeader>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Settings */}
        <div className="lg:col-span-5 surface-card p-5 space-y-4">
          <SegmentedControl
            ariaLabel="ภาษาเอกสาร"
            value={language}
            onChange={setLanguage}
            options={[
              { value: "th", label: "ไทย" },
              { value: "ms-rumi", label: "Melayu (Rumi)" },
              { value: "ms-jawi", label: "ملايو (Jawi)" },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="lbl block mb-1.5">{text.school}</span>
              <input
                value={schoolName}
                readOnly
                className="w-full min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm font-medium text-[var(--ink-muted)] cursor-not-allowed"
              />
            </label>
            <label className="block">
              <span className="lbl block mb-1.5">{text.term}</span>
              <select
                value={activeSettingId}
                onChange={(event) => handleSettingChange(event.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--ink)]"
              >
                <option value="" disabled>--</option>
                {settingsList.map((setting) => (
                  <option key={setting.id} value={String(setting.id)}>
                    {setting.academic_year} / {setting.term}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="lbl block mb-1.5">{text.room}</span>
              <select
                value={classroomId}
                onChange={(event) => setClassroomId(event.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--ink)]"
              >
                <option value="all">{text.allRooms}</option>
                {classrooms.map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {getClassroomName(classroom, language)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="lbl block mb-1.5">{text.date}</span>
              <input
                type="date"
                value={examDate}
                onChange={(event) => setExamDate(event.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--ink)]"
              />
            </label>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="lbl">{text.subjects}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSubjectIds(availableSubjects.map((subject) => subject.id))}
                  disabled={availableSubjects.length === 0 || selectedSubjectIds.length === availableSubjects.length}
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50 cursor-pointer"
                >
                  {text.selectAll}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSubjectIds([])}
                  disabled={selectedSubjectIds.length === 0}
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
                >
                  {text.clearSelection}
                </button>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {selectedSubjectIds.length} / {availableSubjects.length}
                </span>
              </div>
            </div>

            {availableSubjects.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-4 text-sm text-[var(--ink-muted)]">
                {loading ? text.loading : text.noSubjects}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {availableSubjects.map((subject) => (
                  <label
                    key={subject.id}
                    className="flex items-center gap-2.5 min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-medium text-[var(--ink)] cursor-pointer hover:bg-[var(--surface-2)]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSubjectIds.includes(subject.id)}
                      onChange={(event) =>
                        setSelectedSubjectIds((previous) =>
                          event.target.checked
                            ? [...previous, subject.id]
                            : previous.filter((id) => id !== subject.id)
                        )
                      }
                      className="h-4 w-4 accent-[var(--accent)] shrink-0"
                    />
                    <span className="truncate" dir={language === "ms-jawi" ? "rtl" : "ltr"}>
                      {getSubjectName(subject)}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-[var(--ink-muted)] tabular-nums">
            {loading
              ? text.loading
              : `${selectedClassrooms.length} ${text.room} · ${
                  students.filter(
                    (student) => classroomId === "all" || student.classroom_id === classroomId
                  ).length
                } ${text.students}`}
          </p>
        </div>

        {/* Right: Live Preview (Page 1 / N) */}
        <div className="lg:col-span-7 surface-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <FileText className="w-4 h-4 text-[var(--ink-muted)]" />
              <span>ตัวอย่างเอกสาร (หน้าแรก)</span>
            </div>
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {pagePairs.length > 0 ? `หน้า 1 / ${pagePairs.length}` : "0 หน้า"}
            </span>
          </div>

          {pagePairs.length === 0 ? (
            <div className="h-[460px] rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--surface-canvas)] flex flex-col items-center justify-center text-center p-6 text-xs text-[var(--ink-muted)]">
              <FileText className="w-8 h-8 mb-2 opacity-40" />
              <p className="font-semibold text-[var(--ink)]">ยังไม่มีตัวอย่างเอกสาร</p>
              <p className="mt-1">กรุณาเลือกวิชาทางด้านซ้ายเพื่อแสดงตัวอย่างหน้าแรก</p>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-white overflow-hidden">
              <iframe
                sandbox=""
                title="ตัวอย่างใบเซ็นชื่อเข้าห้องสอบ"
                srcDoc={previewHtml}
                className="w-full h-[540px] border-0 bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
