export default function TermSelector({
  settingsList,
  selectedId,
  onSelect,
}: {
  settingsList: { id: number; academic_year: string; term: string; is_active?: boolean }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  if (settingsList.length === 0) {
    return (
      <div className="mb-6 px-5 py-4 rounded-2xl border border-dashed border-border bg-muted text-sm text-subtle-foreground">
        ยังไม่มีปีการศึกษาในระบบ กรุณาเพิ่มที่แท็บ ตั้งค่าระบบ
      </div>
    );
  }
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
      <div className="lbl uppercase shrink-0">
        ปีการศึกษา / เทอม
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {settingsList.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors border cursor-pointer ${
              selectedId === s.id
                ? "bg-[var(--accent)] text-[var(--accent-foreground)] border-[var(--accent)]"
                : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
            }`}
          >
            ปี {s.academic_year} เทอม {s.term}
            {s.is_active && (
              <span
                className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full ${
                  selectedId === s.id
                    ? "bg-white/20 text-[var(--accent-foreground)]"
                    : "bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
                }`}
              >
                Active
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
