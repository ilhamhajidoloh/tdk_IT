import { type DBClassroom, type DBSubject } from "./types";

interface SubjectClassroomPickerProps {
  subjects: DBSubject[];
  /** Classrooms of the chosen subject. */
  classrooms: DBClassroom[];
  subjectId: string;
  classroomId: string;
  onSelectSubject: (subjectId: string) => void;
  onSelectClassroom: (classroomId: string) => void;
  /** Short status shown after a classroom name, e.g. entry progress. */
  classroomNote?: (classroomId: string) => string;
}

/** The one subject and classroom selector shared by the class-based views. */
export default function SubjectClassroomPicker({
  subjects,
  classrooms,
  subjectId,
  classroomId,
  onSelectSubject,
  onSelectClassroom,
  classroomNote,
}: SubjectClassroomPickerProps) {
  if (subjects.length === 0) {
    return (
      <p className="ui-card p-5 text-sm text-muted-foreground">ยังไม่มีวิชาที่กำหนดให้คุณสอนในเทอมนี้</p>
    );
  }

  return (
    <div className="ui-card p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="min-w-0">
          <span className="ui-label">รายวิชา</span>
          <select value={subjectId} onChange={(e) => onSelectSubject(e.target.value)} className="ui-input min-h-11">
            <option value="">— เลือกรายวิชา —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="ui-label">ชั้นเรียน</span>
          <select
            value={classroomId}
            onChange={(e) => onSelectClassroom(e.target.value)}
            disabled={!subjectId}
            className="ui-input min-h-11"
          >
            <option value="">— เลือกชั้นเรียน —</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.name_thai && c.name_thai !== c.name ? ` (${c.name_thai})` : ""}
                {classroomNote ? ` · ${classroomNote(c.id)}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(!subjectId || !classroomId) && (
        <p className="mt-3 text-sm text-muted-foreground">
          {!subjectId ? "เลือกรายวิชาเพื่อเริ่ม" : "เลือกชั้นเรียนเพื่อดูรายชื่อนักเรียน"}
        </p>
      )}
    </div>
  );
}
