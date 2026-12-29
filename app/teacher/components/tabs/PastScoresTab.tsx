"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, History, Lock } from "lucide-react";
import { getList } from "../request";
import { escapeHtml } from "@/app/lib/escapeHtml";
import { getClassroomName } from "@/app/lib/classroom";

type Lang = "th" | "ms-rumi" | "ms-jawi";

const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "th", label: "ไทย" },
  { value: "ms-rumi", label: "Melayu (Rumi)" },
  { value: "ms-jawi", label: "ملايو (Jawi)" },
];

const TEXT = {
  th: { title: "รายงานคะแนนรายวิชา", room: "ชั้นเรียน", subject: "วิชา", term: "ภาคเรียน", no: "ลำดับ", id: "รหัสนักเรียน", name: "ชื่อ - สกุล", mid: "คะแนนเก็บ", fin: "คะแนนสอบ", total: "รวม", percent: "ร้อยละ", grade: "เกรด", count: "รวม", people: "คน", pending: "รอคะแนน", pass: "ผ", fail: "มผ", teacher: "ครูผู้สอน", head: "หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ", print: "พิมพ์ / บันทึก PDF", sheet: "คะแนน", year: "ปี", termWord: "เทอม", roomWord: "ชั้น" },
  "ms-rumi": { title: "Laporan Markah Mengikut Subjek", room: "Kelas", subject: "Subjek", term: "Penggal", no: "Bil.", id: "ID Pelajar", name: "Nama Penuh", mid: "Markah Kursus", fin: "Peperiksaan", total: "Jumlah", percent: "Peratus", grade: "Gred", count: "Jumlah", people: "orang", pending: "Menunggu", pass: "L", fail: "TL", teacher: "Guru Pengajar", head: "Penolong Kanan / Pengetua", print: "Cetak / Simpan PDF", sheet: "Markah", year: "Tahun", termWord: "Penggal", roomWord: "Kelas" },
  "ms-jawi": { title: "لاڤورن مركة ڤلاجرن", room: "کلس", subject: "ڤلاجرن", term: "ڤڠݢل", no: "بيل.", id: "ايدي ڤلاجر", name: "نام ڤنوه", mid: "مركة كڬياتن", fin: "مركة ففريقسأن", total: "جومله", percent: "ڤراتوس", grade: "ݢريد", count: "جومله", people: "اورڠ", pending: "منونݢو", pass: "ل", fail: "تل", teacher: "ݢورو ڤڠاجر", head: "كتوا بهاݢين ڤلاجرن / ڤڠتوا", print: "چتق / سيمڤن PDF", sheet: "مركة", year: "تاهون", termWord: "ڤڠݢل", roomWord: "کلس" },
} as const;
import { assessScore, formatPercent, gradePoint } from "@/app/lib/studentScore";
import type { DBClassroom, DBGrade, DBStudent, DBSubject } from "../types";

interface TermSetting {
  id: number;
  term: string;
  academic_year: string;
  midterm_max_score?: number | null;
  final_max_score?: number | null;
  start_date?: string | null;
  academic_head?: string | null;
  academic_head_signature_key?: string | null;
}

interface PastScoresTabProps {
  token: string | null;
  teacherId?: string;
  isAdmin: boolean;
  activeSettingId: number | null;
  schoolId?: string;
}

/** View-only scores of earlier terms, for the subjects this teacher taught then. */
export default function PastScoresTab({ token, teacherId, isAdmin, activeSettingId, schoolId }: PastScoresTabProps) {
  const [settings, setSettings] = useState<TermSetting[]>([]);
  const [settingId, setSettingId] = useState("");
  const [data, setData] = useState<{ settingId: number; classrooms: DBClassroom[]; students: DBStudent[]; subjects: DBSubject[]; grades: DBGrade[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [schoolNames, setSchoolNames] = useState({ th: "", rumi: "", jawi: "" });
  const [lang, setLang] = useState<Lang>("th");

  useEffect(() => {
    if (!schoolId) return;
    const controller = new AbortController();
    fetch(`/api/public/schools/${encodeURIComponent(schoolId)}`, { signal: controller.signal })
      .then(res => (res.ok ? res.json() : null))
      .then(school => {
        if (school?.name) setSchoolNames({ th: school.name, rumi: school.name_en || school.name, jawi: school.name_jawi || school.name });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [schoolId]);

  // Earlier terms only: the current term is edited in the score entry tab, and
  // a term that has not started has nothing to show.
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getList<TermSetting>("/api/settings", { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(list => {
        if (controller.signal.aborted) return;
        const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
        setSettings(list.filter(s => s.id !== activeSettingId && (!s.start_date || s.start_date.slice(0, 10) <= today)));
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [token, activeSettingId]);

  const setting = settings.find(s => String(s.id) === settingId);

  useEffect(() => {
    if (!token || !setting) return;
    const controller = new AbortController();
    const init = { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal };
    const term = `${setting.term}/${setting.academic_year}`;
    Promise.all([
      getList<DBClassroom>(`/api/public/classrooms?settingId=${setting.id}`, init),
      getList<DBStudent>(`/api/students?settingId=${setting.id}`, init),
      getList<DBSubject>(`/api/subjects?settingId=${setting.id}`, init),
      getList<DBGrade>(`/api/grades?term=${encodeURIComponent(term)}`, init),
    ])
      .then(([classrooms, students, subjects, grades]) => {
        if (controller.signal.aborted) return;
        setFailed(false);
        setData({ settingId: setting.id, classrooms, students, subjects, grades });
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [token, setting]);

  const loaded = data && setting && data.settingId === setting.id ? data : null;
  const loading = Boolean(setting) && !loaded && !failed;

  const mySubjects = useMemo(() => {
    if (!loaded) return [];
    return loaded.subjects
      .filter(s => isAdmin || s.teacher_id === teacherId || s.teacher_ids?.includes(teacherId ?? ""))
      .filter(s => (Number(s.midterm_max_score) || 0) + (Number(s.final_max_score) || 0) > 0)
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name, "th"));
  }, [loaded, isAdmin, teacherId]);

  const subject = mySubjects.find(s => s.id === subjectId);
  // Sorted by room name, numerically ("2" before "10"), not in the order the rooms were assigned.
  const roomIds = (subject?.classroom_ids ?? [])
    .filter(id => !(subject?.score_disabled_classroom_ids ?? []).includes(id))
    .sort((a, b) => {
      const nameOf = (id: string) => loaded?.classrooms.find(c => c.id === id)?.name ?? id;
      return nameOf(a).localeCompare(nameOf(b), "th", { numeric: true });
    });
  const activeRoomId = roomIds.includes(classroomId) ? classroomId : "";
  const defaults = { midterm: Number(setting?.midterm_max_score ?? 50), final: Number(setting?.final_max_score ?? 50) };

  const rows = useMemo(() => {
    if (!loaded || !subject || !activeRoomId) return [];
    const key = subject.name.trim().toLowerCase();
    return loaded.students
      .filter(s => s.classroom_id === activeRoomId)
      .sort((a, b) => (a.student_number ?? 9999) - (b.student_number ?? 9999) || a.name.localeCompare(b.name, "th"))
      .map(st => {
        const grade = loaded.grades.find(g => g.student_id === st.student_id && g.subject?.trim().toLowerCase() === key);
        return { st, result: assessScore(grade, subject, defaults) };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, subject, activeRoomId, setting]);

  const exportExcel = async () => {
    if (!subject || !setting || rows.length === 0) return;
    const XLSX = await import("xlsx");
    const x = TEXT[lang];
    const roomName = getClassroomName(loaded?.classrooms.find(c => c.id === activeRoomId), lang);
    const header = [x.no, x.id, x.name, `${x.mid} (${rows[0].result.midMax})`, `${x.fin} (${rows[0].result.finMax})`, `${x.total} (${rows[0].result.max})`, x.percent, x.grade];
    const body = rows.map(({ st, result }) => {
      const graded = result.status === "graded";
      return [
        st.student_number ?? "", st.student_id, st.name,
        result.mid ?? "", result.fin ?? "",
        graded ? result.total : result.status === "pending" ? x.pending : "",
        graded ? Number(result.percent.toFixed(2)) : "",
        graded ? (subject.subject_type === "activity" ? (result.percent >= 50 ? x.pass : x.fail) : gradePoint(result.percent).toFixed(1)) : "",
      ];
    });
    const sheet = XLSX.utils.aoa_to_sheet([
      [`${subjectName(subject)} · ${x.roomWord} ${roomName} · ${x.year} ${setting.academic_year} ${x.termWord} ${setting.term}`],
      [],
      header,
      ...body,
    ]);
    sheet["!cols"] = [{ wch: 8 }, { wch: 16 }, { wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 8 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, subjectName(subject).replace(/[\\/*?:[\]]/g, "").slice(0, 31) || x.sheet);
    XLSX.writeFile(wb, `${x.sheet}_${subject.name}_${roomName}_${setting.term}-${setting.academic_year}.xlsx`);
  };

  const subjectName = (sub: DBSubject) =>
    (lang === "ms-rumi" ? sub.name_rumi : lang === "ms-jawi" ? sub.name_jawi : sub.name_thai)?.trim() || sub.name;

  // Same A4 sheet layout as the exam signature form; the browser saves it as PDF.
  const exportPdf = () => {
    if (!subject || !setting || rows.length === 0) return;
    const x = TEXT[lang];
    const rtl = lang === "ms-jawi";
    const roomName = getClassroomName(loaded?.classrooms.find(c => c.id === activeRoomId), lang);
    const schoolName = lang === "th" ? schoolNames.th : lang === "ms-rumi" ? schoolNames.rumi : schoolNames.jawi;
    const { midMax, finMax, max } = rows[0].result;
    const cell = "border:1px solid #475569;padding:5px;";
    const body = rows.map(({ st, result }, i) => {
      const graded = result.status === "graded";
      const isActivity = subject.subject_type === "activity";
      const grade = !graded ? "" : isActivity ? (result.percent >= 50 ? x.pass : x.fail) : gradePoint(result.percent).toFixed(1);
      return `<tr><td style="${cell}text-align:center;width:6%">${escapeHtml(st.student_number ?? i + 1)}</td>
        <td style="${cell}text-align:center;width:14%">${escapeHtml(st.student_id)}</td>
        <td style="${cell}text-align:${rtl ? "right" : "left"}">${escapeHtml(st.name)}</td>
        <td style="${cell}text-align:center">${escapeHtml(result.mid ?? "")}</td>
        <td style="${cell}text-align:center">${escapeHtml(result.fin ?? "")}</td>
        <td style="${cell}text-align:center;font-weight:700">${graded ? result.total : result.status === "pending" ? x.pending : ""}</td>
        <td style="${cell}text-align:center">${graded ? formatPercent(result.percent) : ""}</td>
        <td style="${cell}text-align:center;font-weight:700">${grade}</td></tr>`;
    }).join("");
    const teacherIds = subject.teacher_ids?.length ? subject.teacher_ids : subject.teacher_id ? [subject.teacher_id] : [];
    const teacherList = subject.teacher_names?.length ? subject.teacher_names : subject.teacher_name ? [subject.teacher_name] : [];
    const dots = "........................................................";
    const teacherImg = teacherIds.length === 1
      ? `<img src="/api/signatures/proxy?type=teacher&id=${encodeURIComponent(teacherIds[0])}&settingId=${setting.id}" style="max-height:44px;max-width:130px;object-fit:contain" onerror="this.style.visibility='hidden'">`
      : "";
    const headImg = setting.academic_head_signature_key
      ? `<img src="/api/signatures/proxy?type=academic_head&id=${setting.id}" style="max-height:44px;max-width:130px;object-fit:contain" onerror="this.style.visibility='hidden'">`
      : "";
    const sign = (img: string, name: string, role: string) => `<div style="flex:1;text-align:center">
      <div style="height:46px;display:flex;align-items:flex-end;justify-content:center">${img}</div>
      <div style="width:180px;border-bottom:1px dotted #94a3b8;margin:4px auto 6px"></div>
      <div style="font-weight:700">( ${escapeHtml(name)} )</div><div style="color:#64748b;font-size:12px">${role}</div></div>`;
    const win = window.open("", "_blank");
    if (!win) return;
    const title = `${subjectName(subject)} · ${x.roomWord} ${roomName}`;
    win.document.write(`<!doctype html><html lang="${lang === "th" ? "th" : "ms"}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>:root{--s:1}*{box-sizing:border-box}body{font-family:${rtl ? "Amiri" : "Sarabun"},Sarabun,sans-serif;color:#111827;margin:0;background:#f1f5f9}
.toolbar{position:fixed;top:16px;${rtl ? "left" : "right"}:16px;display:flex;gap:8px;align-items:center}
.toolbar button{background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer}
.toolbar .fs{background:#fff;color:#334155;border:1px solid #cbd5e1;padding:8px 12px}
.page{width:210mm;min-height:297mm;margin:12px auto;background:#fff;padding:18mm 15mm}
h1{text-align:center;font-size:calc(18px*var(--s));margin:0 0 4px;min-height:24px}h2{text-align:center;font-size:calc(22px*var(--s));margin:0 0 12px}
.details{display:flex;flex-wrap:wrap;gap:8px 24px;border-top:1px solid #94a3b8;border-bottom:1px solid #94a3b8;padding:9px 0;margin-bottom:14px;font-size:calc(14px*var(--s))}
table{border-collapse:collapse;width:100%;font-size:calc(12px*var(--s))}th{background:#e2e8f0;border:1px solid #475569;padding:6px 4px}
.total{text-align:${rtl ? "left" : "right"};font-weight:700;margin-top:10px;font-size:calc(14px*var(--s))}
.signs{display:flex;gap:32px;margin-top:42px;font-size:calc(14px*var(--s));page-break-inside:avoid}
@media print{body{background:#fff}.toolbar{display:none}.page{margin:0;width:auto;min-height:auto}@page{size:A4 portrait;margin:12mm}}</style></head><body>
<div class="toolbar"><button class="fs" type="button" onclick="var r=document.documentElement,v=parseFloat(r.style.getPropertyValue('--s')||1);r.style.setProperty('--s',Math.max(.7,v-.1))">A−</button><button class="fs" type="button" onclick="var r=document.documentElement,v=parseFloat(r.style.getPropertyValue('--s')||1);r.style.setProperty('--s',Math.min(1.4,v+.1))">A+</button><button type="button" onclick="window.print()">${x.print}</button></div>
<section class="page"><h1>${escapeHtml(schoolName || " ")}</h1><h2>${x.title}</h2>
<div class="details"><span><b>${x.room}:</b> ${escapeHtml(roomName)}</span><span><b>${x.subject}:</b> ${escapeHtml(subjectName(subject))}</span><span><b>${x.term}:</b> ${escapeHtml(`${setting.term}/${setting.academic_year}`)}</span></div>
<table><thead><tr><th>${x.no}</th><th>${x.id}</th><th>${x.name}</th><th>${x.mid}<br>(${midMax})</th><th>${x.fin}<br>(${finMax})</th><th>${x.total}<br>(${max})</th><th>${x.percent}</th><th>${x.grade}</th></tr></thead><tbody>${body}</tbody></table>
<p class="total">${x.count}: ${rows.length} ${x.people}</p>
<div class="signs">${sign(teacherImg, teacherList.length ? teacherList.join(", ") : dots, x.teacher)}${sign(headImg, setting.academic_head || dots, x.head)}</div></section></body></html>`);
    win.document.close();
  };

  const field = "min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2 text-sm font-medium text-[var(--ink)]";

  return (
    <div className="space-y-5">
      <div className="surface-card p-5 space-y-4">
        <div className="flex items-start gap-3">
          <History className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden />
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">คะแนนย้อนหลัง</h2>
            <p className="text-xs text-[var(--ink-muted)]">ดูคะแนนภาคเรียนที่ผ่านมาของวิชาที่ท่านสอน ดูได้อย่างเดียว แก้ไขไม่ได้</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="lbl mb-1.5 block">ปีการศึกษา / ภาคเรียน</span>
            <select
              className={field}
              value={settingId}
              onChange={e => { setSettingId(e.target.value); setSubjectId(""); setClassroomId(""); }}
            >
              <option value="">-- เลือกภาคเรียน --</option>
              {settings.map(s => <option key={s.id} value={String(s.id)}>ปี {s.academic_year} เทอม {s.term}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="lbl mb-1.5 block">วิชา</span>
            <select
              className={field}
              value={subject ? subject.id : ""}
              disabled={!loaded}
              onChange={e => { setSubjectId(e.target.value); setClassroomId(""); }}
            >
              <option value="">-- เลือกวิชา --</option>
              {mySubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="lbl mb-1.5 block">ห้องเรียน</span>
            <select className={field} value={activeRoomId} disabled={!subject} onChange={e => setClassroomId(e.target.value)}>
              <option value="">-- เลือกห้องเรียน --</option>
              {roomIds.map(id => {
                const room = loaded?.classrooms.find(c => c.id === id);
                return <option key={id} value={id}>{room?.name ?? id}</option>;
              })}
            </select>
          </label>
        </div>
      </div>

      {failed ? (
        <p role="alert" className="rounded-lg border border-status-danger/30 bg-status-danger-soft p-4 text-sm font-semibold text-status-danger">
          โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง
        </p>
      ) : settings.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm text-[var(--ink-muted)]">ยังไม่มีภาคเรียนย้อนหลัง</p>
      ) : loading ? (
        <p className="p-6 text-center text-sm text-[var(--ink-muted)]">กำลังโหลดข้อมูล...</p>
      ) : !loaded ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm text-[var(--ink-muted)]">เลือกภาคเรียนเพื่อดูคะแนนย้อนหลัง</p>
      ) : mySubjects.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm text-[var(--ink-muted)]">ไม่พบวิชาที่ท่านสอนในภาคเรียนนี้</p>
      ) : !subject || !activeRoomId ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm text-[var(--ink-muted)]">เลือกวิชาและห้องเรียน</p>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
            <div className="text-sm font-bold text-[var(--ink)]">
              {subject.name} · ปี {setting?.academic_year} เทอม {setting?.term}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                ภาษาเอกสาร
                <select
                  value={lang}
                  onChange={e => setLang(e.target.value as Lang)}
                  className="min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 text-xs font-semibold text-[var(--ink)]"
                >
                  {LANG_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)]">
                <Lock className="h-3.5 w-3.5" aria-hidden /> ดูอย่างเดียว
              </span>
              <button
                type="button"
                onClick={() => void exportExcel()}
                disabled={rows.length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden /> ส่งออก Excel
              </button>
              <button
                type="button"
                onClick={exportPdf}
                disabled={rows.length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50 cursor-pointer"
              >
                <FileText className="h-4 w-4" aria-hidden /> ส่งออก PDF
              </button>
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--ink-muted)]">ไม่มีนักเรียนในห้องนี้</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--surface-canvas)] text-xs text-[var(--ink-muted)]">
                  <tr>
                    <th className="w-14 px-3 py-2.5 text-center font-bold">เลขที่</th>
                    <th className="px-3 py-2.5 text-left font-bold">นักเรียน</th>
                    <th className="w-28 px-3 py-2.5 text-right font-bold">คะแนนเก็บ</th>
                    <th className="w-28 px-3 py-2.5 text-right font-bold">คะแนนสอบ</th>
                    <th className="w-28 px-3 py-2.5 text-right font-bold">รวม</th>
                    <th className="w-20 px-3 py-2.5 text-right font-bold">ร้อยละ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {rows.map(({ st, result }) => (
                    <tr key={st.id}>
                      <td className="px-3 py-2.5 text-center text-xs tabular-nums">{st.student_number ?? "—"}</td>
                      <td className="px-3 py-2.5">
                        <div className="text-xs font-semibold text-[var(--ink)]">{st.name}</div>
                        <div className="text-xs tabular-nums text-[var(--ink-muted)]">{st.student_id}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">{result.mid ?? "—"}/{result.midMax}</td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">{result.fin ?? "—"}/{result.finMax}</td>
                      <td className="px-3 py-2.5 text-right text-xs font-bold tabular-nums">
                        {result.status === "graded" ? `${result.total}/${result.max}` : result.status === "pending" ? "รอคะแนน" : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                        {result.status === "graded" ? formatPercent(result.percent) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
