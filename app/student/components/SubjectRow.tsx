import { type ReactNode } from "react";

interface SubjectRowProps {
  name: string;
  meta: ReactNode;
  score: number | string;
  max: number;
  percent?: string | null;
  grade: string;
  gradeDetail?: string | null;
  color: string;
}

export default function SubjectRow({ name, meta, score, max, percent, grade, gradeDetail, color }: SubjectRowProps) {
  return (
    <li className="flex items-center gap-3 px-4 sm:px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground break-words">{name}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{meta}</p>
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className="text-base font-extrabold text-foreground leading-tight">
          <span className="sr-only">คะแนน </span>
          {score}
          <span className="text-xs font-medium text-muted-foreground">/{max}</span>
        </p>
        {percent && <p className="text-xs text-muted-foreground">{percent}</p>}
      </div>
      <div className={`w-16 shrink-0 rounded-lg border py-1.5 text-center leading-tight ${color}`}>
        <p className="text-sm font-extrabold">
          <span className="sr-only">ผล </span>
          {grade}
        </p>
        {gradeDetail && <p className="text-[11px] font-semibold">{gradeDetail}</p>}
      </div>
    </li>
  );
}
