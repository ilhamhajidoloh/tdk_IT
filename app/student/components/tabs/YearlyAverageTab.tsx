import { Clock, Lock, TrendingUp, Award } from "lucide-react";
import SubjectRow from "../SubjectRow";
import { type CombinedActivityResult, getGradeInfo, PENDING_STYLE } from "../types";
import { isGradeReleased } from "../../../lib/gradeRelease";
import { formatPercent } from "../../../lib/studentScore";

interface YearlySubject {
  name: string;
  totalScore: number;
  totalMax: number;
  percent: number;
  credits: number;
  point: number;
  isActivity?: boolean;
  pending?: boolean;
}

interface CombinedGpaData {
  value: string;
  credits: number;
  percentage: number | null;
  academicYear: string;
  termCount: number;
  subjects: YearlySubject[];
  yearlyCombinedActivity?: CombinedActivityResult | null;
  useYearlyCombinedActivity?: boolean;
}

interface YearlyAverageTabProps {
  combinedGpaData: CombinedGpaData | null;
  settingsList?: any[];
  academicYear?: string | number;
}

export default function YearlyAverageTab({ combinedGpaData, settingsList = [], academicYear }: YearlyAverageTabProps) {
  // Checked first: the API withholds unreleased terms, so there is no combined data then.
  const yearSettings = settingsList.filter((s) => String(s.academic_year) === String(academicYear));

  if (!yearSettings.every((s) => isGradeReleased(s))) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <div>
          <h2 className="font-bold text-foreground text-base">เฉลี่ยรวมทั้งปีการศึกษา</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            ปีการศึกษา {academicYear} · รวม {yearSettings.length} เทอม
          </p>
        </div>
        <div className="ui-card p-10 text-center space-y-3 bg-status-warn-soft border-status-warn/30">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-status-warn-soft text-status-warn flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-bold text-foreground text-base">
            ผลการเรียนเฉลี่ยรวมทั้งปียังไม่เปิดเผยสำหรับนักเรียน
          </h2>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            ผลการเรียนในบางภาคเรียนของปีการศึกษา {academicYear} ยังไม่ถึงเวลากำหนดเปิดประกาศ
          </p>
        </div>
      </div>
    );
  }

  if (!combinedGpaData) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <div>
          <h2 className="font-bold text-foreground text-base">เฉลี่ยรวมทั้งปีการศึกษา</h2>
          <p className="text-xs text-muted-foreground mt-0.5">คำนวณจากคะแนนทั้ง 2 เทอมของปีการศึกษารวมกัน</p>
        </div>
        <div className="ui-card p-10 sm:p-14 text-center">
          <div className="w-14 h-14 mx-auto mb-4 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="font-bold text-foreground mb-1 text-base">ยังไม่มีข้อมูลเฉลี่ยรวม</h2>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            ต้องมีคะแนนครบทั้ง 2 เทอมของปีการศึกษาเดียวกันจึงจะคำนวณได้
          </p>
        </div>
      </div>
    );
  }

  const gpaNum = parseFloat(combinedGpaData.value);
  const pendingCount = combinedGpaData.subjects.filter((s) => s.pending).length;
  const gpaColor =
    Number.isNaN(gpaNum)
      ? "text-muted-foreground"
      : gpaNum >= 3.5
      ? "text-status-ok"
      : gpaNum >= 2.5
      ? "text-primary"
      : gpaNum >= 1.5
      ? "text-status-warn"
      : "text-status-danger";

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-bold text-foreground text-base">เฉลี่ยรวมทั้งปีการศึกษา</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            ปีการศึกษา {combinedGpaData.academicYear} · รวม {combinedGpaData.termCount} เทอม
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
          <TrendingUp className="w-3.5 h-3.5" />
          {combinedGpaData.subjects.length} รายวิชา
        </span>
      </div>

      {/* Combined GPA Summary */}
      <div className="ui-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-primary/70" />
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-muted-foreground">เกรดเฉลี่ยสะสมทั้งปี</div>
            <div className={`text-3xl font-extrabold leading-tight ${gpaColor}`}>
              {combinedGpaData.value}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-2">
            <span>{combinedGpaData.credits} หน่วยกิตรวม</span>
            <span className="text-foreground font-bold">{formatPercent(combinedGpaData.percentage)}</span>
          </div>
          <div role="progressbar"
            aria-label="คะแนนเฉลี่ยรวมทั้งปี"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(100, combinedGpaData.percentage ?? 0))}
            aria-valuetext={formatPercent(combinedGpaData.percentage ?? 0)}
            className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, combinedGpaData.percentage ?? 0)}%` }}
            />
          </div>
        </div>
      </div>

      {pendingCount > 0 && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Clock className="w-3.5 h-3.5 shrink-0" /> ยังไม่รวม {pendingCount} วิชาที่คะแนนไม่ครบ
        </p>
      )}

      {/* Per-subject breakdown */}
      <ul className="ui-card divide-y divide-border overflow-hidden">
        {combinedGpaData.useYearlyCombinedActivity && combinedGpaData.yearlyCombinedActivity && (() => {
          const combined = combinedGpaData.yearlyCombinedActivity;
          return (
            <SubjectRow
              name="ผลกิจกรรมรวมทั้งปี"
              meta={`รวมจาก: ${combinedGpaData.subjects.filter((s) => s.isActivity).map((s) => s.name).join(", ")}`}
              score={combined.pending ? "—" : combined.totalScore}
              max={combined.totalMax}
              percent={combined.pending ? null : formatPercent(combined.percent)}
              grade={combined.label}
              color={combined.color}
            />
          );
        })()}

        {combinedGpaData.subjects.map((sub) => {
          const isActivity = !!sub.isActivity;
          const combinedActResult =
            isActivity && combinedGpaData.useYearlyCombinedActivity
              ? combinedGpaData.yearlyCombinedActivity
              : null;

          const info = sub.pending && !combinedActResult
            ? { letter: "รอคะแนน", ...PENDING_STYLE }
            : isActivity
            ? combinedActResult
              ? { letter: combinedActResult.label, color: combinedActResult.color, bar: combinedActResult.bar }
              : sub.percent >= 50
              ? {
                  letter: "ผ่าน",
                  color: "bg-status-ok-soft text-status-ok border-status-ok/30",
                  bar: "bg-status-ok",
                }
              : {
                  letter: "ไม่ผ่าน",
                  color: "bg-status-danger-soft text-status-danger border-status-danger/30",
                  bar: "bg-status-danger",
                }
            : getGradeInfo(sub.percent);

          return (
            <SubjectRow
              key={sub.name}
              name={sub.name}
              meta={isActivity ? "กิจกรรม" : `${sub.credits} หน่วยกิต`}
              score={sub.pending ? "—" : sub.totalScore}
              max={sub.totalMax}
              percent={sub.pending ? null : formatPercent(sub.percent)}
              grade={isActivity || sub.pending ? info.letter : sub.point.toFixed(1)}
              gradeDetail={!isActivity && !sub.pending ? info.letter : null}
              color={info.color}
            />
          );
        })}
      </ul>
    </div>
  );
}
