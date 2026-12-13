"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { getClassroomName } from "@/app/lib/classroom";
import { Button, Drawer } from "./ui";

/** เท่าที่ตารางนี้ใช้จากผลของ /api/grades/status */
export interface MatrixRow {
  subject_id: string | number;
  subject_name: string;
  teacher_name?: string | null;
  classroom_id?: string | number | null;
  classroom_name?: string | null;
  classroom_name_thai?: string | null;
  classroom_name_rumi?: string | null;
  classroom_name_jawi?: string | null;
  total_students: number | string;
  graded_students: number | string;
}

export interface MatrixCell {
  subjectId: string;
  subjectName: string;
  classroomId: string;
  classroomName: string;
  classroomLabel: string;
  teachers: string[];
  total: number;
  graded: number;
}

interface MissingStudent {
  id: string | number;
  student_id: string;
  student_name: string;
  student_number: number | string | null;
  midterm_score: number | null;
  final_score: number | null;
}

/** รวมแถวที่ครูหลายคนสอนวิชาเดียวกัน ให้เหลือหนึ่งช่องต่อวิชา·ห้อง */
export function buildMatrix(rows: MatrixRow[]) {
  const cells = new Map<string, MatrixCell>();
  const subjects = new Map<string, string>();
  const classrooms = new Map<string, string>();

  for (const row of rows) {
    const total = Number(row.total_students) || 0;
    if (row.classroom_id === null || row.classroom_id === undefined || !row.classroom_name || total === 0) continue;
    const subjectId = String(row.subject_id);
    const classroomId = String(row.classroom_id);
    const key = `${subjectId}|${classroomId}`;
    const existing = cells.get(key);
    if (existing) {
      if (row.teacher_name && !existing.teachers.includes(row.teacher_name)) existing.teachers.push(row.teacher_name);
      continue;
    }
    const classroomLabel = getClassroomName({
      name: row.classroom_name,
      name_thai: row.classroom_name_thai,
      name_rumi: row.classroom_name_rumi,
      name_jawi: row.classroom_name_jawi,
    });
    subjects.set(subjectId, row.subject_name);
    classrooms.set(classroomId, classroomLabel);
    cells.set(key, {
      subjectId,
      subjectName: row.subject_name,
      classroomId,
      classroomName: row.classroom_name,
      classroomLabel,
      teachers: row.teacher_name ? [row.teacher_name] : [],
      total,
      graded: Math.min(Number(row.graded_students) || 0, total),
    });
  }

  const all = Array.from(cells.values());
  return {
    cells,
    subjects: Array.from(subjects),
    classrooms: Array.from(classrooms).sort((a, b) => a[1].localeCompare(b[1], "th", { numeric: true })),
    total: all.length,
    complete: all.filter((c) => c.graded >= c.total).length,
    inProgress: all.filter((c) => c.graded > 0 && c.graded < c.total).length,
    notStarted: all.filter((c) => c.graded === 0).length,
  };
}

const TONE = {
  complete: "bg-[var(--status-ok-soft)] text-[var(--status-ok)] border-transparent",
  partial: "bg-[var(--status-warn-soft)] text-[var(--status-warn)] border-transparent",
  none: "bg-[var(--status-danger-soft)] text-[var(--status-danger)] border-[var(--status-danger)]",
};

export default function GradeMatrix({
  rows,
  termKey,
  token,
  onEnterScores,
}: {
  rows: MatrixRow[];
  /** เช่น "1/2568" */
  termKey: string;
  token?: string | null;
  /** ไม่ส่งมา = ผู้ใช้ไม่มีสิทธิ์เมนูคะแนนนักเรียน จึงไม่แสดงปุ่มกรอก */
  onEnterScores?: (studentCode: string) => void;
}) {
  const matrix = useMemo(() => buildMatrix(rows), [rows]);
  const [open, setOpen] = useState<MatrixCell | null>(null);
  const [missing, setMissing] = useState<MissingStudent[] | null>(null);
  const [error, setError] = useState(false);
  const requestRef = useRef(0);

  const close = useCallback(() => {
    requestRef.current += 1;
    setOpen(null);
  }, []);

  const openCell = async (cell: MatrixCell) => {
    const request = ++requestRef.current;
    setOpen(cell);
    setMissing(null);
    setError(false);
    try {
      const params = new URLSearchParams({ subjectName: cell.subjectName, classroomId: cell.classroomId, term: termKey });
      const res = await fetch(`/api/grades/status/students?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(String(res.status));
      const data: MissingStudent[] = await res.json();
      if (request !== requestRef.current) return;
      setMissing(data.filter((s) => s.midterm_score === null || s.final_score === null));
    } catch {
      if (request === requestRef.current) setError(true);
    }
  };

  if (matrix.total === 0) return null;

  return (
    <>
      <div className="overflow-x-auto pb-1">
        <table className="border-separate border-spacing-1 w-full min-w-[640px]">
          <thead>
            <tr>
              <th scope="col" className="text-left text-sm font-semibold px-2 py-1 sticky left-0 z-10 bg-background">
                วิชา
              </th>
              {matrix.classrooms.map(([id, label]) => (
                <th key={id} scope="col" className="text-sm font-semibold px-1 py-1">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.subjects.map(([subjectId, subjectName]) => (
              <tr key={subjectId}>
                <th scope="row" className="text-left text-sm font-bold px-2 min-w-32 sticky left-0 z-10 bg-background">
                  {subjectName}
                </th>
                {matrix.classrooms.map(([classroomId, classroomLabel]) => {
                  const cell = matrix.cells.get(`${subjectId}|${classroomId}`);
                  if (!cell) {
                    return (
                      <td key={classroomId} className="text-center text-sm text-muted-foreground" aria-label="ไม่มีวิชานี้ในห้อง">
                        –
                      </td>
                    );
                  }
                  const done = cell.graded >= cell.total;
                  const state = done ? "complete" : cell.graded > 0 ? "partial" : "none";
                  const note = done ? "" : cell.graded > 0 ? `ขาด ${cell.total - cell.graded}` : "ยังไม่เริ่ม";
                  return (
                    <td key={classroomId} className="p-0">
                      <button
                        type="button"
                        onClick={() => openCell(cell)}
                        aria-label={`${subjectName} ${classroomLabel} กรอกแล้ว ${cell.graded} จาก ${cell.total} คน`}
                        className={`w-full min-w-20 min-h-[52px] px-2 py-1 border rounded-[3px] font-bold text-sm leading-tight tabular-nums cursor-pointer hover:outline-2 hover:outline-[var(--primary)] ${TONE[state]}`}
                      >
                        {done ? "ครบ" : `${cell.graded}/${cell.total}`}
                        {note && <span className="block text-xs font-semibold">{note}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={open !== null}
        onClose={close}
        title={open ? `${open.subjectName} ${open.classroomLabel}` : ""}
        subtitle={open ? `${open.teachers.join(", ") || "ยังไม่ระบุครู"} · กรอกแล้ว ${open.graded}/${open.total} คน` : ""}
      >
        {error ? (
          <div className="space-y-3 text-sm">
            <p>โหลดรายชื่อไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองใหม่</p>
            <Button variant="secondary" onClick={() => open && openCell(open)}>
              ลองใหม่
            </Button>
          </div>
        ) : missing === null ? (
          <p className="text-sm text-muted-foreground">กำลังโหลดรายชื่อ...</p>
        ) : missing.length === 0 ? (
          <p className="text-sm">กรอกคะแนนครบทุกคนแล้ว</p>
        ) : (
          <>
            <p className="text-sm font-semibold mb-2">ยังกรอกไม่ครบ {missing.length} คน</p>
            <ul className="divide-y divide-[var(--border-hairline)]">
              {missing.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {s.student_number ? `${s.student_number}. ` : ""}
                      {s.student_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {s.midterm_score === null && s.final_score === null
                        ? "ยังไม่มีคะแนน"
                        : s.midterm_score === null
                          ? "ขาดคะแนนกลางภาค"
                          : "ขาดคะแนนปลายภาค"}
                    </div>
                  </div>
                  {onEnterScores && (
                    <Button variant="secondary" onClick={() => onEnterScores(s.student_id)}>
                      กรอกคะแนน
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Drawer>
    </>
  );
}
