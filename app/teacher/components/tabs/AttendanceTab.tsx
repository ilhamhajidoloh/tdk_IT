import { CheckSquare, Loader2, Save } from "lucide-react";
import type { DBStudent, DBClassroom, DBSubject, AttendanceYearlyRow } from "../types";

interface AttendanceTabProps {
  mySubjects: DBSubject[];
  attendanceSubjectId: string;
  attendanceClassroomId: string;
  attendanceClassroomOptions: DBClassroom[];
  attendanceClassroomStudents: DBStudent[];
  attendanceRows: Record<string, AttendanceYearlyRow>;
  totalWeeks: number;
  attendanceLoading: boolean;
  attendanceSaving: boolean;
  onSetDays: (studentId: string, field: keyof Omit<AttendanceYearlyRow, "student_id">, value: string) => void;
  onSaveRow: (student: DBStudent) => void;
  onSaveAll: () => void;
}

export default function AttendanceTab(props: AttendanceTabProps) {
  const {
    mySubjects,
    attendanceSubjectId,
    attendanceClassroomId,
    attendanceClassroomOptions,
    attendanceClassroomStudents,
    attendanceRows,
    totalWeeks,
    attendanceLoading,
    attendanceSaving,
    onSetDays,
    onSaveRow,
    onSaveAll,
  } = props;

  const selectedSubject = mySubjects.find((s) => s.id === attendanceSubjectId);
  const selectedClassroom = attendanceClassroomOptions.find((c) => c.id === attendanceClassroomId);
  const inputClass =
    "w-16 sm:w-20 rounded-lg border border-input bg-card px-2 py-1.5 text-center text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-primary transition-colors";

  const renderStudent = (student: DBStudent, index: number, mobile = false) => {
    const filled = Boolean(attendanceRows[student.student_id]);
    const row = attendanceRows[student.student_id] ?? {
      student_id: student.student_id,
      present_days: 0,
      sick_leave_days: 0,
      personal_leave_days: 0,
    };
    const used = row.present_days + row.sick_leave_days + row.personal_leave_days;
    const absentDays = Math.max(0, totalWeeks - used);
    const pct = filled && totalWeeks > 0 ? `${((row.present_days / totalWeeks) * 100).toFixed(1)}%` : "—";
    const fields = [
      { key: "present_days" as const, label: "มาเรียน" },
      { key: "sick_leave_days" as const, label: "ลาป่วย" },
      { key: "personal_leave_days" as const, label: "ลากิจ" },
    ];

    if (mobile) {
      return (
        <div key={student.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-semibold text-sm text-foreground truncate">
                {index + 1}. {student.name}
              </div>
              <div className="text-xs text-primary font-semibold font-mono mt-0.5">
                {student.student_id}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSaveRow(student)}
              disabled={attendanceSaving}
              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-95 disabled:opacity-50 shrink-0"
            >
              บันทึก
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {fields.map((field) => (
              <label key={field.key} className="text-center">
                <span className="block text-xs font-medium text-muted-foreground mb-1">
                  {field.label}
                </span>
                <input
                  type="number"
                  min="0"
                  max={Math.max(0, totalWeeks - (used - row[field.key]))}
                  value={filled ? row[field.key] : ""}
                  placeholder="—"
                  onChange={(e) => onSetDays(student.student_id, field.key, e.target.value)}
                  className={`${inputClass} !w-full`}
                />
              </label>
            ))}
          </div>

          <div className="flex justify-between text-xs font-semibold border-t border-border pt-2.5">
            <span className="text-muted-foreground">
              {filled ? `รวม ${used}/${totalWeeks} สัปดาห์` : "ยังไม่ได้กรอก"}
            </span>
            <span className={filled ? "text-status-danger" : "text-muted-foreground"}>{filled ? `ขาดเรียน ${absentDays} สัปดาห์` : "—"}</span>
            <span className="text-primary">{pct}</span>
          </div>
        </div>
      );
    }

    return (
      <tr key={student.id} className="hover:bg-muted/30 transition-colors">
        <td className="px-4 py-3 text-muted-foreground text-sm">{index + 1}</td>
        <td className="px-4 py-3">
          <div className="font-semibold text-foreground text-sm">{student.name}</div>
          <div className="text-xs text-primary font-mono">{student.student_id}</div>
        </td>
        {fields.map((field) => (
          <td key={field.key} className="px-4 py-3 text-right">
            <input
              type="number"
              aria-label={`${field.label} ${student.name} (สัปดาห์)`}
              min="0"
              max={Math.max(0, totalWeeks - (used - row[field.key]))}
              value={filled ? row[field.key] : ""}
                  placeholder="—"
              onChange={(e) => onSetDays(student.student_id, field.key, e.target.value)}
              className={inputClass}
            />
          </td>
        ))}
        <td className="px-4 py-3 text-right font-semibold text-foreground">
          {filled ? `${used}/${totalWeeks}` : <span className="text-xs text-muted-foreground font-semibold">ยังไม่ได้กรอก</span>}
        </td>
        <td className="px-4 py-3 text-right font-semibold text-status-danger">
          {filled ? absentDays : "—"}
        </td>
        <td className="px-4 py-3 text-right font-semibold text-primary">{pct}</td>
        <td className="px-4 py-3 text-center">
          <button
            type="button"
            onClick={() => onSaveRow(student)}
            disabled={attendanceSaving}
            className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-95 disabled:opacity-50"
          >
            บันทึก
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5 motion-panel-in">
      {attendanceSubjectId && attendanceClassroomId && (
        <div className="ui-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div>
                <div className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-primary" />
                  เช็คชื่อ: {selectedSubject?.name} / {selectedClassroom?.name}
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">
                  กรอกเป็นจำนวนสัปดาห์ · ลาป่วยและลากิจไม่นับเป็นมาเรียน · ขาดทั้งหมดให้ใส่ 0 ที่ช่องมาเรียน
                </p>
              </div>
            </div>
            <span className="rounded-xl px-3 py-1.5 text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              จำนวนสัปดาห์: {totalWeeks || "ยังไม่ได้กำหนด"}
            </span>
          </div>

          {attendanceLoading ? (
            <div className="p-10 text-center text-muted-foreground text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
              กำลังโหลดข้อมูล...
            </div>
          ) : totalWeeks === 0 ? (
            <div className="p-8 text-center text-status-warn bg-status-warn-soft text-sm font-semibold">
              แอดมินต้องกำหนดจำนวนสัปดาห์ก่อนบันทึก
            </div>
          ) : (
            <>
              <div className="md:hidden p-3 space-y-3">
                {attendanceClassroomStudents.map((s, i) => renderStudent(s, i, true))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="tabular-nums w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="bg-muted/60 border-b border-border text-xs text-muted-foreground">
                      <th className="px-4 py-3 text-left font-semibold">#</th>
                      <th className="px-4 py-3 text-left font-semibold">ชื่อ-สกุล</th>
                      <th className="px-4 py-3 text-right font-semibold">มาเรียน (สัปดาห์)</th>
                      <th className="px-4 py-3 text-right font-semibold">ลาป่วย</th>
                      <th className="px-4 py-3 text-right font-semibold">ลากิจ</th>
                      <th className="px-4 py-3 text-right font-semibold">รวม</th>
                      <th className="px-4 py-3 text-right font-semibold">ขาดเรียน</th>
                      <th className="px-4 py-3 text-right font-semibold">% มาเรียน</th>
                      <th className="px-4 py-3 text-center font-semibold">บันทึก</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {attendanceClassroomStudents.map((s, i) => renderStudent(s, i))}
                  </tbody>
                </table>
              </div>
              <div className="p-4 border-t border-border bg-muted/20 flex justify-end">
                <button
                  type="button"
                  onClick={onSaveAll}
                  disabled={attendanceSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-95 transition-opacity disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {attendanceSaving ? "กำลังบันทึก..." : "บันทึกทั้งหมด"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
