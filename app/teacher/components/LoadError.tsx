import { AlertTriangle, RotateCw } from "lucide-react";

interface LoadErrorProps {
  title: string;
  detail?: string;
  onRetry: () => void;
}

/** Shown in place of data that failed to load, so it never reads as "no data". */
export default function LoadError({ title, detail, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="ui-card p-8 text-center">
      <AlertTriangle className="w-7 h-7 mx-auto mb-3 text-destructive" />
      <p className="font-semibold text-foreground text-sm">{title}</p>
      <p className="text-sm text-muted-foreground mt-1">
        {detail ?? "กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่"}
      </p>
      <div className="flex flex-wrap justify-center gap-2 mt-4">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
          ลองใหม่
        </button>
      </div>
    </div>
  );
}
