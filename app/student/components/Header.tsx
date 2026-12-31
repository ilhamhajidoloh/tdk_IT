"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, KeyRound, LogOut, User, CircleUserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import ThemeToggle from "../../components/ThemeToggle";
import { SchoolLogo, useSchoolBrand } from "../../components/SchoolBrand";

interface HeaderProps {
  studentName: string;
  studentCode: string;
  classroomName: string;
  userEmail?: string | null;
  onConnectGoogle: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
  schoolId?: string | null;
}

const ITEM = "flex w-full min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-muted text-left";

export default function Header({
  studentName,
  studentCode,
  classroomName,
  userEmail,
  onConnectGoogle,
  onChangePassword,
  onLogout,
  schoolId,
}: HeaderProps) {
  const { school } = useSchoolBrand(schoolId);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <header className="app-cover sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[3.75rem] flex items-center justify-between gap-3">
        {/* Brand & Student Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 ring-1 ring-border bg-muted shadow-xs">
            <SchoolLogo school={school} schoolKey={schoolId} className="w-full h-full" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-foreground text-sm sm:text-[15px] leading-snug line-clamp-2 break-words">
              {studentName}
            </div>
            <div className="text-xs text-muted-foreground font-medium truncate mt-0.5">
              <span className="sm:hidden">นักเรียน · ห้อง {classroomName || "—"} · {studentCode}</span>
              <span className="hidden sm:inline">
                นักเรียน · {school?.name ? `${school.name} · ` : ""}ห้อง {classroomName || "—"} · รหัส {studentCode}
              </span>
            </div>
          </div>
        </div>

        {/* Account menu */}
        <div
          ref={menuRef}
          className="relative shrink-0"
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
          }}
        >
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="account-menu"
            aria-label="เมนูบัญชี"
            title="เมนูบัญชี"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border bg-card"
          >
            <CircleUserRound className="w-5 h-5" />
          </button>

          {open && (
            <div id="account-menu" className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-border bg-card p-1.5 shadow-lg">
              <button type="button" onClick={choose(() => router.push("/student/profile"))} className={ITEM}>
                <User className="w-4 h-4 text-muted-foreground" />
                โปรไฟล์ของฉัน
              </button>
              <button type="button" onClick={choose(onConnectGoogle)} className={ITEM}>
                <Mail className="w-4 h-4 text-muted-foreground" />
                <span className="min-w-0">
                  {userEmail ? "เชื่อมต่ออีเมลแล้ว" : "เชื่อมต่อบัญชีอีเมล"}
                  {userEmail && <span className="block truncate text-xs text-muted-foreground">{userEmail}</span>}
                </span>
              </button>
              <button type="button" onClick={choose(onChangePassword)} className={ITEM}>
                <KeyRound className="w-4 h-4 text-muted-foreground" />
                เปลี่ยนรหัสผ่าน
              </button>
              <ThemeToggle showLabel className={ITEM} />
              <div className="my-1 border-t border-border" />
              <button type="button" onClick={choose(onLogout)} className={`${ITEM} !text-status-danger`}>
                <LogOut className="w-4 h-4" />
                ออกจากระบบ
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
