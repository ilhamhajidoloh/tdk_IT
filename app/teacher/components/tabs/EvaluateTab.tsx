import { useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { formatThaiDateRange } from "../../../lib/format";
import { RWT_TOPICS, RATING_LEVELS } from "../../../lib/evaluation";
import { type DBStudent, type EvaluationTopic, type EvaluationRecord } from "../types";

/** Unsaved ratings: student_id -> "category:topicKey" -> rating. */
export type EvalDrafts = Record<string, Record<string, number>>;

interface EvaluateTabProps {
  isEvalActive: boolean;
  isGradingActive: boolean;
  isEvalTermActive: boolean;
  settingsStartDate: string;
  settingsEndDate: string;

  evalSubjectId: string;
  evalClassroomId: string;
  evalClassroomStudents: DBStudent[];

  evalActiveTopics: EvaluationTopic[];
  /** Saved records of this subject and term. */
  evalRecords: EvaluationRecord[];
  evalRecordsLoading: boolean;

  drafts: EvalDrafts;
  saving: boolean;
  /** A null rating drops the unsaved change. */
  onSetRating: (studentId: string, key: string, rating: number | null) => void;
  onSaveStudent: (student: DBStudent) => Promise<boolean>;
  /** Saves every draft in the room, after asking the teacher to confirm. */
  onSaveAll: () => void;
  onDiscardAll: () => void;
  onCancelEvaluation: (student: DBStudent) => void;
}

interface Topic {
  key: string;
  label: string;
  sub?: string;
  group: "คุณลักษณะอันพึงประสงค์" | "การอ่าน คิดวิเคราะห์ และเขียน";
}

export default function EvaluateTab({
  isEvalActive,
  isGradingActive,
  isEvalTermActive,
  settingsStartDate,
  settingsEndDate,
  evalSubjectId,
  evalClassroomId,
  evalClassroomStudents,
  evalActiveTopics,
  evalRecords,
  evalRecordsLoading,
  drafts,
  saving,
  onSetRating,
  onSaveStudent,
  onSaveAll,
  onDiscardAll,
  onCancelEvaluation,
}: EvaluateTabProps) {
  const [search, setSearch] = useState("");
  const [currentId, setCurrentId] = useState("");
  const [bulkTopic, setBulkTopic] = useState("all");
  const [bulkRating, setBulkRating] = useState("");
  const [bulkOnlyEmpty, setBulkOnlyEmpty] = useState(true);
  const [bulkNote, setBulkNote] = useState({ room: "", text: "" });
  const studentCardRef = useRef<HTMLDivElement>(null);

  const topics: Topic[] = [
    ...evalActiveTopics.map((t): Topic => ({ key: `character:${t.id}`, label: t.name_th, group: "คุณลักษณะอันพึงประสงค์" })),
    ...RWT_TOPICS.map((t): Topic => ({ key: `rwt:${t.key}`, label: t.th, sub: `${t.rumi} · ${t.jawi}`, group: "การอ่าน คิดวิเคราะห์ และเขียน" })),
  ];

  const saved = new Map(evalRecords.map(r => [`${r.student_id}|${r.category}:${r.topic_key}`, r.rating]));
  const savedRating = (studentId: string, key: string) => saved.get(`${studentId}|${key}`);
  const rating = (studentId: string, key: string) => drafts[studentId]?.[key] ?? savedRating(studentId, key);
  const filledCount = (studentId: string) => topics.filter(t => rating(studentId, t.key) !== undefined).length;
  const hasSaved = (studentId: string) => evalRecords.some(r => r.student_id === studentId);

  const completeCount = evalClassroomStudents.filter(
    s => topics.every(t => savedRating(s.student_id, t.key) !== undefined)
  ).length;
  const draftStudents = evalClassroomStudents.filter(s => drafts[s.student_id]);
  const locked = !isEvalActive || saving;
  const room = `${evalSubjectId}|${evalClassroomId}`;

  const query = search.trim().toLowerCase();
  const rows = query
    ? evalClassroomStudents.filter(s => s.name.toLowerCase().includes(query) || s.student_id.toLowerCase().includes(query))
    : evalClassroomStudents;

  const currentIndex = Math.max(0, evalClassroomStudents.findIndex(s => s.student_id === currentId));
  const current = evalClassroomStudents[currentIndex];
  const isLast = currentIndex === evalClassroomStudents.length - 1;

  const goTo = (index: number) => {
    const target = evalClassroomStudents[index];
    if (!target) return;
    setCurrentId(target.student_id);
    studentCardRef.current?.scrollIntoView({ block: "start" });
  };

  const saveAndNext = async () => {
    if (!current) return;
    if (drafts[current.student_id] && !(await onSaveStudent(current))) return;
    if (!isLast) goTo(currentIndex + 1);
  };

  // Fills drafts only; nothing is written until the teacher saves and confirms.
  const applyBulk = () => {
    if (bulkRating === "") return;
    const value = Number(bulkRating);
    const keys = bulkTopic === "all" ? topics.map(t => t.key) : [bulkTopic];
    let changed = 0;
    for (const s of evalClassroomStudents) {
      for (const key of keys) {
        const before = rating(s.student_id, key);
        if (before === value || (bulkOnlyEmpty && before !== undefined)) continue;
        onSetRating(s.student_id, key, value);
        changed++;
      }
    }
    setBulkNote({ room, text: changed > 0 ? `ใส่ค่าแล้ว ${changed} ช่อง ยังไม่บันทึก ตรวจแล้วกด "บันทึก"` : "ไม่มีช่องที่ต้องเปลี่ยน" });
  };

  const notice = !isEvalTermActive
    ? "ระบบเปิดให้ประเมินคุณลักษณะเฉพาะภาคเรียนที่ 2 ของปีการศึกษานั้นๆ"
    : !isGradingActive
      ? `ระบบปิดรับการประเมินชั่วคราว — นอกช่วงเวลา ${formatThaiDateRange(settingsStartDate, settingsEndDate)}`
      : "";

  const ready = Boolean(evalSubjectId && evalClassroomId);

  return (
    <div className="space-y-5 motion-panel-in">
      {notice && (
        <div className="flex items-start gap-3 bg-status-danger-soft border border-border text-foreground px-5 py-4 rounded-xl text-sm font-semibold">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-status-danger" />
          <span>{notice}</span>
        </div>
      )}

      {ready && evalRecordsLoading && (
        <p className="ui-card p-12 text-center text-muted-foreground text-sm">กำลังโหลดข้อมูลการประเมิน...</p>
      )}
      {ready && !evalRecordsLoading && !current && (
        <p className="ui-card p-12 text-center text-muted-foreground text-sm">ไม่มีนักเรียนในชั้นเรียนนี้</p>
      )}

      {ready && !evalRecordsLoading && current && (
        <>
          <p className="text-sm text-muted-foreground tabular-nums">
            {evalClassroomStudents.length} คน · บันทึกครบทุกหัวข้อแล้ว {completeCount} คน
          </p>

          {/* Desktop: students x topics */}
          <div className="hidden md:block ui-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-wrap items-end gap-3">
              <label className="min-w-0 w-64">
                <span className="ui-label">ตั้งค่าทั้งห้อง: หัวข้อ</span>
                <select value={bulkTopic} onChange={e => setBulkTopic(e.target.value)} disabled={locked} className="ui-input min-h-11">
                  <option value="all">ทุกหัวข้อ</option>
                  {topics.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </label>
              <label className="w-40">
                <span className="ui-label">ผลการประเมิน</span>
                <select value={bulkRating} onChange={e => setBulkRating(e.target.value)} disabled={locked} className="ui-input min-h-11">
                  <option value="">— เลือก —</option>
                  {RATING_LEVELS.map(l => <option key={l.value} value={l.value}>{l.th}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 min-h-11 text-sm text-foreground cursor-pointer">
                <input type="checkbox" checked={bulkOnlyEmpty} onChange={e => setBulkOnlyEmpty(e.target.checked)} disabled={locked} className="w-4 h-4" />
                เฉพาะช่องที่ยังว่าง
              </label>
              <button type="button" onClick={applyBulk} disabled={locked || bulkRating === ""} className="ui-btn ui-btn-outline min-h-11 disabled:opacity-50 disabled:cursor-not-allowed">
                ใส่ให้ {evalClassroomStudents.length} คน
              </button>
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ชื่อหรือรหัสนักเรียน"
                aria-label="ค้นหานักเรียน"
                className="ui-input min-h-11 !w-56 ml-auto"
              />
              <p role="status" className="basis-full text-sm font-semibold text-foreground empty:hidden">
                {bulkNote.room === room && draftStudents.length > 0 ? bulkNote.text : ""}
              </p>
            </div>

            <div className="overflow-auto max-h-[70vh]">
              <table className="tabular-nums w-full text-sm border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th scope="col" className="sticky left-0 top-0 z-20 bg-muted border-b border-r border-border px-4 py-3 text-left text-xs font-semibold text-muted-foreground min-w-56">
                      นักเรียน
                    </th>
                    {topics.map((t, i) => (
                      <th
                        key={t.key}
                        scope="col"
                        className={`sticky top-0 z-10 bg-muted border-b border-border px-2 py-3 align-bottom text-left text-xs font-semibold text-foreground min-w-32 ${i > 0 && topics[i - 1].group !== t.group ? "border-l" : ""}`}
                      >
                        {(i === 0 || topics[i - 1].group !== t.group) && (
                          <span className="block mb-1 font-semibold text-muted-foreground whitespace-nowrap">{t.group}</span>
                        )}
                        {t.label}
                        {t.sub && <span className="block font-normal text-muted-foreground">{t.sub}</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(s => (
                    <tr key={s.id}>
                      <th scope="row" className="sticky left-0 z-10 bg-card border-b border-r border-border px-4 py-2 text-left font-normal">
                        <div className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-foreground">{s.name}</div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {s.student_number !== null && `เลขที่ ${s.student_number} · `}
                              {filledCount(s.student_id)}/{topics.length} หัวข้อ
                            </div>
                            {drafts[s.student_id] && (
                              <div className="flex items-center gap-1 text-xs font-semibold text-foreground">
                                <Pencil className="w-3.5 h-3.5 shrink-0 text-status-warn" />
                                ยังไม่บันทึก
                              </div>
                            )}
                          </div>
                          {hasSaved(s.student_id) && (
                            <button
                              type="button"
                              onClick={() => onCancelEvaluation(s)}
                              disabled={locked}
                              aria-label={`ยกเลิกการประเมินของ ${s.name}`}
                              title="ยกเลิกการประเมินนักเรียนคนนี้"
                              className="shrink-0 w-9 h-9 grid place-items-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </th>
                      {topics.map(t => {
                        const value = rating(s.student_id, t.key);
                        const edited = drafts[s.student_id]?.[t.key] !== undefined;
                        return (
                          <td key={t.key} className={`border-b border-border px-1.5 py-2 ${edited ? "bg-status-warn-soft" : ""}`}>
                            <select
                              value={value ?? ""}
                              onChange={e => onSetRating(s.student_id, t.key, e.target.value === "" ? null : Number(e.target.value))}
                              disabled={locked}
                              aria-label={`${s.name} · ${t.label}${edited ? " (ยังไม่บันทึก)" : ""}`}
                              className={`ui-input min-h-11 !px-2 ${edited ? "!border-status-warn border-dashed" : ""}`}
                            >
                              {/* A saved rating cannot be blanked one cell at a time. */}
                              <option value="" disabled={savedRating(s.student_id, t.key) !== undefined}>—</option>
                              {RATING_LEVELS.map(l => <option key={l.value} value={l.value}>{l.th}</option>)}
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">ไม่พบนักเรียนตามคำค้นหา</p>}
            </div>
          </div>

          {/* Mobile: one student at a time */}
          <div ref={studentCardRef} className="md:hidden ui-card scroll-mt-24">
            <div className="p-4 border-b border-border space-y-2">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => goTo(currentIndex - 1)} disabled={currentIndex === 0 || saving} aria-label="คนก่อนหน้า" className="ui-btn ui-btn-outline shrink-0 w-11 h-11 !p-0 disabled:opacity-40">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <select value={current.student_id} onChange={e => setCurrentId(e.target.value)} disabled={saving} aria-label="เลือกนักเรียน" className="ui-input min-h-11 min-w-0">
                  {evalClassroomStudents.map((s, i) => (
                    <option key={s.id} value={s.student_id}>
                      {i + 1}. {s.name} · {filledCount(s.student_id)}/{topics.length}{drafts[s.student_id] ? " · ยังไม่บันทึก" : ""}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => goTo(currentIndex + 1)} disabled={isLast || saving} aria-label="คนถัดไป" className="ui-btn ui-btn-outline shrink-0 w-11 h-11 !p-0 disabled:opacity-40">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground tabular-nums">
                  คนที่ {currentIndex + 1}/{evalClassroomStudents.length} · {current.student_id} · ประเมินแล้ว {filledCount(current.student_id)}/{topics.length} หัวข้อ
                </p>
                {hasSaved(current.student_id) && (
                  <button type="button" onClick={() => onCancelEvaluation(current)} disabled={locked} className="shrink-0 min-h-11 px-2 text-sm font-semibold text-destructive disabled:opacity-40">
                    ยกเลิกการประเมิน
                  </button>
                )}
              </div>
            </div>

            <div className="px-4">
              {topics.map((t, i) => (
                <fieldset key={t.key} disabled={locked} className="py-3 border-b border-border last:border-b-0">
                  <legend className="sr-only">{t.label}</legend>
                  {(i === 0 || topics[i - 1].group !== t.group) && (
                    <p className="text-sm font-semibold text-muted-foreground mb-2">{t.group}</p>
                  )}
                  <p className="text-sm font-semibold text-foreground mb-2" aria-hidden="true">
                    {t.label}
                    {t.sub && <span className="font-normal text-muted-foreground"> · {t.sub}</span>}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RATING_LEVELS.map(l => {
                      const selected = rating(current.student_id, t.key) === l.value;
                      return (
                        <button
                          key={l.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onSetRating(current.student_id, t.key, l.value)}
                          className={`min-h-11 px-1 rounded-lg text-sm font-semibold border disabled:opacity-50 ${
                            selected ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border"
                          }`}
                        >
                          {l.th}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>

          {/* Save bar; right padding keeps clear of the chat button. */}
          {isEvalActive && (
            <div className="sticky bottom-0 z-30 bg-card border border-border rounded-xl p-3 md:pr-20">
              <div className="md:hidden space-y-2">
                {draftStudents.some(s => s.student_id !== current.student_id) && (
                  <button type="button" onClick={onSaveAll} disabled={saving} className="ui-btn ui-btn-outline w-full min-h-11 !whitespace-normal">
                    บันทึกทั้งหมดที่ค้าง {draftStudents.length} คน
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void saveAndNext()}
                  disabled={saving || (isLast && !drafts[current.student_id])}
                  className="w-full min-h-11 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:bg-muted disabled:text-muted-foreground"
                >
                  {saving ? "กำลังบันทึก..." : isLast ? "บันทึก" : drafts[current.student_id] ? "บันทึกและไปคนถัดไป" : "ไปคนถัดไป"}
                </button>
              </div>
              <div className="hidden md:flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {draftStudents.length > 0 ? `ยังไม่บันทึก ${draftStudents.length} คน` : "ไม่มีรายการที่ต้องบันทึก"}
                </p>
                <div className="flex items-center gap-2">
                  {draftStudents.length > 0 && (
                    <button type="button" onClick={onDiscardAll} disabled={saving} className="ui-btn ui-btn-ghost min-h-11">
                      ทิ้งการแก้ไข
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSaveAll}
                    disabled={saving || draftStudents.length === 0}
                    className="min-h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed cursor-pointer"
                  >
                    {saving ? "กำลังบันทึก..." : "บันทึก"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
