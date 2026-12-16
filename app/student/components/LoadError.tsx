import { AlertTriangle, RotateCw } from "lucide-react";

interface LoadErrorProps {
  title: string;
  message?: string;
  onRetry: () => void;
  onLogout?: () => void;
}

export default function LoadError({ title, message = "ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง", onRetry, onLogout }: LoadErrorProps) {
  return (
    <div role="alert" className="ui-card p-8 sm:p-10 text-center space-y-3">
      <AlertTriangle className="w-7 h-7 mx-auto text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <h3 className="font-bold text-foreground text-base">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">{message}</p>
      <div className="flex justify-center gap-2 flex-wrap pt-1">
        <button type="button" onClick={onRetry} className="ui-btn ui-btn-outline min-h-11">
          <RotateCw className="w-4 h-4" aria-hidden="true" /> ลองใหม่
        </button>
        {onLogout && (
          <button type="button" onClick={onLogout} className="ui-btn ui-btn-outline min-h-11">
            ออกจากระบบ
          </button>
        )}
      </div>
    </div>
  );
}
