import { formatPercent, rankOrder } from "../../lib/studentScore";
export interface RankingRow {
  student_id: string; student_name: string; student_number: number | null;
  classroom_id: string; classroom_name: string; total_score: number; max_possible: number;
  percentage: number; gpa: number; subject_count: number;
  pending_count: number; school_rank: number | null; classroom_rank: number | null; school_total: number; classroom_total: number;
}

export default function RankingLists({
  myClassroomId,
  homeroomClassName,
  rankingsData,
  suffix,
}: {
  myClassroomId: string;
  homeroomClassName: string | undefined;
  rankingsData: RankingRow[];
  suffix?: string;
}) {
  const classroomRankings = rankingsData.filter(r => r.classroom_id === myClassroomId).sort((a, b) => rankOrder(a.classroom_rank) - rankOrder(b.classroom_rank) || b.percentage - a.percentage);
  const schoolRankingsForClass = rankingsData.filter(r => r.classroom_id === myClassroomId).sort((a, b) => rankOrder(a.school_rank) - rankOrder(b.school_rank) || b.percentage - a.percentage);

  if (classroomRankings.length === 0) {
    return (
      <div className="ui-card p-10 text-center text-muted-foreground font-semibold text-sm">
        {rankingsData.length === 0
          ? "ยังไม่มีผลการเรียนสำหรับเทอมนี้ จึงยังไม่สามารถจัดอันดับได้"
          : "ไม่มีข้อมูลนักเรียนในห้องนี้สำหรับช่วงเวลาที่เลือก"}
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      {/* Classroom Ranking */}
      <div className="ui-card overflow-hidden motion-panel-in">
        <div className="px-5 py-4 bg-muted border-b border-primary/30">
          <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" /></svg>
            อันดับในห้อง {homeroomClassName}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {classroomRankings.length} คน{suffix}
          </p>
        </div>
        {/* Desktop: Table */}
        <div className="hidden md:block overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="tabular-nums w-full text-sm">
            <thead className="bg-muted text-muted-foreground text-sm sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2.5 text-center font-semibold w-14">อันดับ</th>
                <th className="text-left px-3 py-2.5 font-semibold">ชื่อ-นามสกุล</th>
                <th className="px-3 py-2.5 text-right font-semibold w-20">เปอร์เซ็นต์</th>
                <th className="px-3 py-2.5 text-right font-semibold w-16">GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {classroomRankings.map(s => (
                <tr key={`cr-${s.student_id}`} className={`transition-colors ${rankOrder(s.classroom_rank) <= 3 ? "bg-status-warn-soft" : "hover:bg-muted"}`}>
                  <td className="px-3 py-2.5 text-center">
                    {rankOrder(s.classroom_rank) <= 3 ? (
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-semibold bg-accent-soft text-foreground border border-primary`}>
                        {s.classroom_rank ?? "—"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-semibold text-sm">{s.classroom_rank ?? "—"}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground text-sm">{s.student_name}</div>
                    <div className="text-sm text-subtle-foreground">{s.student_id}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`text-sm font-semibold ${s.subject_count === 0 ? "text-muted-foreground" : s.percentage >= 80 ? "text-status-ok" : s.percentage >= 60 ? "text-status-warn" : s.percentage >= 50 ? "text-status-warn" : "text-status-danger"}`}>
                      {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`inline-block px-2 py-0.5 rounded-lg text-sm font-semibold ${s.subject_count === 0 ? "bg-muted text-muted-foreground" : s.gpa >= 3.0 ? "bg-status-ok-soft text-status-ok" : s.gpa >= 2.0 ? "bg-status-warn-soft text-status-warn" : s.gpa >= 1.0 ? "bg-status-warn-soft text-status-warn" : "bg-status-danger-soft text-status-danger"}`}>
                      {s.subject_count === 0 ? "ยังไม่มีคะแนน" : s.gpa.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mobile: Cards */}
        <div className="md:hidden max-h-[500px] overflow-y-auto p-3 space-y-2.5">
          {classroomRankings.map(s => (
            <div key={`cr-mob-${s.student_id}`} className={`p-3 rounded-xl border border-border flex items-center justify-between gap-3 ${rankOrder(s.classroom_rank) <= 3 ? "bg-status-warn-soft border-status-warn/30" : "bg-card"}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">
                  {rankOrder(s.classroom_rank) <= 3 ? (
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-semibold bg-accent-soft text-foreground border border-primary`}>
                      {s.classroom_rank ?? "—"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-muted text-muted-foreground font-semibold text-xs">
                      {s.classroom_rank ?? "—"}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground text-sm truncate">{s.student_name}</div>
                  <div className="text-sm text-subtle-foreground">รหัส {s.student_id}{s.pending_count > 0 && ` · ยังไม่จัดอันดับ (ขาด ${s.pending_count} วิชา)`}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-right">
                <div>
                  <div className={`text-sm font-semibold ${s.subject_count === 0 ? "text-muted-foreground" : s.percentage >= 80 ? "text-status-ok" : s.percentage >= 60 ? "text-status-warn" : s.percentage >= 50 ? "text-status-warn" : "text-status-danger"}`}>
                    {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                  </div>
                  <span className={`inline-block px-1.5 py-0.5 rounded text-sm font-semibold ${s.subject_count === 0 ? "bg-muted text-muted-foreground" : s.gpa >= 3.0 ? "bg-status-ok-soft text-status-ok" : s.gpa >= 2.0 ? "bg-status-warn-soft text-status-warn" : s.gpa >= 1.0 ? "bg-status-warn-soft text-status-warn" : "bg-status-danger-soft text-status-danger"}`}>
                    {s.subject_count === 0 ? "ยังไม่มีคะแนน" : `GPA ${s.gpa.toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* School Ranking */}
      <div className="ui-card overflow-hidden motion-panel-in">
        <div className="px-5 py-4 bg-muted border-b border-primary/30">
          <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" /></svg>
            อันดับทั้งโรงเรียน
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            เฉพาะนักเรียนห้อง {homeroomClassName} · จาก {rankingsData.length} คนทั้งหมด{suffix} · คิดจากคะแนนที่บันทึกแล้ว ช่องที่ว่างนับเป็น 0
          </p>
        </div>
        {/* Desktop: Table */}
        <div className="hidden md:block overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="tabular-nums w-full text-sm">
            <thead className="bg-muted text-muted-foreground text-sm sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2.5 text-center font-semibold w-14">อันดับ</th>
                <th className="text-left px-3 py-2.5 font-semibold">ชื่อ-นามสกุล</th>
                <th className="px-3 py-2.5 text-right font-semibold w-20">เปอร์เซ็นต์</th>
                <th className="px-3 py-2.5 text-right font-semibold w-16">GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {schoolRankingsForClass.map(s => (
                <tr key={`sr-${s.student_id}`} className="hover:bg-muted transition-colors">
                  <td className="px-3 py-2.5 text-center">
                    {rankOrder(s.school_rank) <= 3 ? (
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-semibold bg-accent-soft text-foreground border border-primary`}>
                        {s.school_rank ?? "—"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-semibold text-sm">{s.school_rank ?? "—"}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground text-sm">{s.student_name}</div>
                    <div className="text-sm text-subtle-foreground">{s.student_id} · อันดับ {s.school_rank ?? "—"}/{s.school_total}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`text-sm font-semibold ${s.subject_count === 0 ? "text-muted-foreground" : s.percentage >= 80 ? "text-status-ok" : s.percentage >= 60 ? "text-status-warn" : s.percentage >= 50 ? "text-status-warn" : "text-status-danger"}`}>
                      {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`inline-block px-2 py-0.5 rounded-lg text-sm font-semibold ${s.subject_count === 0 ? "bg-muted text-muted-foreground" : s.gpa >= 3.0 ? "bg-status-ok-soft text-status-ok" : s.gpa >= 2.0 ? "bg-status-warn-soft text-status-warn" : s.gpa >= 1.0 ? "bg-status-warn-soft text-status-warn" : "bg-status-danger-soft text-status-danger"}`}>
                      {s.subject_count === 0 ? "ยังไม่มีคะแนน" : s.gpa.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Mobile: Cards */}
        <div className="md:hidden max-h-[500px] overflow-y-auto p-3 space-y-2.5">
          {schoolRankingsForClass.map(s => (
            <div key={`sr-mob-${s.student_id}`} className="p-3 rounded-xl border border-border flex items-center justify-between gap-3 bg-card">
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">
                  {rankOrder(s.school_rank) <= 3 ? (
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-semibold bg-accent-soft text-foreground border border-primary`}>
                      {s.school_rank ?? "—"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-muted text-muted-foreground font-semibold text-xs">
                      {s.school_rank ?? "—"}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground text-sm truncate">{s.student_name}</div>
                  <div className="text-sm text-subtle-foreground">รหัส {s.student_id} • อันดับโรงเรียน {s.school_rank ?? "—"}/{s.school_total}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-right">
                <div>
                  <div className={`text-sm font-semibold ${s.subject_count === 0 ? "text-muted-foreground" : s.percentage >= 80 ? "text-status-ok" : s.percentage >= 60 ? "text-status-warn" : s.percentage >= 50 ? "text-status-warn" : "text-status-danger"}`}>
                    {s.subject_count === 0 ? "—" : formatPercent(s.percentage)}
                  </div>
                  <span className={`inline-block px-1.5 py-0.5 rounded text-sm font-semibold ${s.subject_count === 0 ? "bg-muted text-muted-foreground" : s.gpa >= 3.0 ? "bg-status-ok-soft text-status-ok" : s.gpa >= 2.0 ? "bg-status-warn-soft text-status-warn" : s.gpa >= 1.0 ? "bg-status-warn-soft text-status-warn" : "bg-status-danger-soft text-status-danger"}`}>
                    {s.subject_count === 0 ? "ยังไม่มีคะแนน" : `GPA ${s.gpa.toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
