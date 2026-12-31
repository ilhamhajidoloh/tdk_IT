"use client";

import { Mail, KeyRound, LogOut, User, Shield, GraduationCap } from "lucide-react";
import ThemeToggle from "../../components/ThemeToggle";
import { SchoolLogo, useSchoolBrand } from "../../components/SchoolBrand";

interface HeaderProps {
  teacherName: string;
  homeroomClassName: string | null;
  isGradingActive: boolean;
  term: string;
  userEmail?: string | null;
  onConnectGoogle: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
  /** Lets the page check for unsaved work before leaving. */
  onNavigate: (path: string) => void;
  schoolId?: string | null;
  isCoAdmin?: boolean;
}

export default function Header({
  teacherName,
  homeroomClassName,
  isGradingActive,
  term,
  userEmail,
  onConnectGoogle,
  onChangePassword,
  onLogout,
  onNavigate,
  schoolId,
  isCoAdmin,
}: HeaderProps) {
  const { school } = useSchoolBrand(schoolId);

  return (
    <header className="app-cover sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[3.75rem] flex items-center justify-between gap-3">
        {/* Left: Logo + Teacher Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden min-[420px]:block w-10 h-10 rounded-xl overflow-hidden shrink-0 ring-1 ring-border bg-muted">
            <SchoolLogo school={school} schoolKey={schoolId} className="w-full h-full" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-foreground text-sm sm:text-[15px] leading-tight truncate">
                {teacherName || "ครู"}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-primary/10 text-primary shrink-0">
                <GraduationCap className="w-3 h-3" />
                ครูผู้สอน
              </span>
            </div>
            <div className="text-xs text-muted-foreground font-medium truncate mt-0.5"><span className="sm:hidden">ครูผู้สอน · </span>
              {school?.name ? (
                <span>
                  {school.name}
                  {homeroomClassName && (
                    <span className="hidden sm:inline text-subtle-foreground"> · ประจำชั้น {homeroomClassName}</span>
                  )}
                </span>
              ) : homeroomClassName ? (
                `ครูประจำชั้น · ${homeroomClassName}`
              ) : (
                "ระบบจัดการคะแนน"
              )}
            </div>
          </div>
        </div>

        {/* Center: Grading Status Pill */}
        <div
          className={`hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border shrink-0 ${
            isGradingActive
              ? "bg-status-ok-soft text-status-ok border-status-ok/30"
              : "bg-status-danger-soft text-status-danger border-status-danger/30"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isGradingActive ? "bg-status-ok" : "bg-status-danger"
            }`}
          />
          {isGradingActive ? `เปิดบันทึก · เทอม ${term}` : "ปิดบันทึก · นอกช่วงเวลา"}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isCoAdmin && (
            <button
              type="button"
              onClick={() => onNavigate("/admin")}
              title="ไปหน้าระบบแอดมิน (ผู้ช่วยผู้ดูแลระบบ)"
              aria-label="ไปหน้าระบบแอดมิน"
              className="flex items-center gap-1.5 text-sm font-semibold text-status-warn bg-status-warn-soft hover:bg-status-warn/20 h-9 px-2.5 sm:px-3 rounded-xl transition-colors border border-status-warn/30"
            >
              <Shield className="w-4 h-4 text-status-warn" />
              <span className="hidden lg:inline">หน้าระบบแอดมิน</span>
            </button>
          )}

          <ThemeToggle className="!h-9 !w-9 !rounded-xl" />

          <button
            type="button"
            onClick={() => onNavigate("/teacher/profile")}
            title="โปรไฟล์ของฉัน"
            aria-label="โปรไฟล์ของฉัน"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border bg-card"
          >
            <User className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onConnectGoogle}
            title={userEmail ? `เชื่อมต่ออีเมลแล้ว: ${userEmail}` : "เชื่อมต่อบัญชีอีเมล"}
            aria-label="เชื่อมต่อบัญชีอีเมล"
            className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-colors border ${
              userEmail
                ? "text-status-ok border-status-ok/30 bg-status-ok-soft hover:bg-status-ok/20"
                : "text-muted-foreground border-border bg-card hover:text-foreground hover:bg-muted"
            }`}
          >
            <Mail className="w-4 h-4" />
            {userEmail && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-status-ok" />
            )}
          </button>

          <button
            type="button"
            onClick={onChangePassword}
            title="เปลี่ยนรหัสผ่าน"
            aria-label="เปลี่ยนรหัสผ่าน"
            className="hidden sm:flex w-9 h-9 rounded-xl items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border bg-card"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
            className="flex items-center gap-1.5 text-sm font-semibold text-status-danger bg-status-danger-soft hover:bg-status-danger/20 h-9 px-2.5 sm:px-3.5 rounded-xl transition-colors border border-status-danger/30"
          >
            <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </header>
  );
}
