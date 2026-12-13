"use client";

import { Mail, Key, LogOut, User, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import ThemeToggle from "../../components/ThemeToggle";
import { formatThaiDate } from "../../lib/format";
import type { DBUser } from "./types";
import SchoolSelector from "./SchoolSelector";
import { useAuth } from "../../lib/useAuth";
import { SchoolLogo, useSchoolBrand } from "../../components/SchoolBrand";

interface AdminHeaderProps {
  adminUser: DBUser | null;
  selectedSchoolId: string | null;
  onSchoolChange: (schoolId: string) => void;
  handleConnectGoogle: () => void;
  handleChangePassword: () => void;
  handleLogout: () => void;
}

export default function AdminHeader({
  adminUser,
  selectedSchoolId,
  onSchoolChange,
  handleConnectGoogle,
  handleChangePassword,
  handleLogout,
}: AdminHeaderProps) {
  const { user } = useAuth();
  const router = useRouter();
  const isSuperAdmin = user?.role === "super_admin";
  const isCoAdminTeacher = adminUser?.role === "teacher" || user?.role === "teacher" || Boolean(adminUser?.is_co_admin) || Boolean(user?.is_co_admin);
  const schoolKey = selectedSchoolId || adminUser?.school_id;
  const { school } = useSchoolBrand(schoolKey);

  return (
    <header className="admin-cover sticky top-0 z-20">
      <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="relative">
            <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-white relative border-2 border-[var(--gold)]">
              <SchoolLogo school={school} schoolKey={schoolKey} className="w-full h-full" />
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold leading-snug">
              {school?.name || "ระบบแอดมิน"}
            </h1>
            <p className="truncate text-xs font-medium text-white/75">
              จัดการโครงสร้างระบบและผู้ใช้งาน
            </p>
          </div>
        </div>

        {isSuperAdmin && (
          <SchoolSelector selectedSchoolId={selectedSchoolId} onSchoolChange={onSchoolChange} />
        )}

        <div className="hidden sm:flex flex-col items-end mr-2">
          <span className="text-sm font-bold">
            สวัสดี, {adminUser?.username || "ผู้ดูแลระบบ"}
          </span>
          <span className="text-xs text-white/70">
            {formatThaiDate(new Date().toISOString())}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isCoAdminTeacher && (
            <button
              onClick={() => router.push("/teacher")}
              title="สลับไปยังหน้าระบบครู (Teacher Portal)"
              className="cover-btn"
            >
              <GraduationCap className="w-4 h-4" />
              <span className="hidden md:inline">หน้าระบบครู</span>
            </button>
          )}

          <ThemeToggle className="!h-10 !w-10 !rounded-[3px] !border-[var(--cover-line)] !bg-[var(--cover-2)] !text-white" />

          <button
            onClick={() => router.push(isSuperAdmin ? "/super-admin/profile" : "/admin/profile")}
            title="โปรไฟล์"
            aria-label="โปรไฟล์"
            className="cover-btn"
          >
            <User className="w-4 h-4" />
          </button>

          <button
            onClick={handleConnectGoogle}
            title={
              adminUser?.email
                ? `เชื่อมต่อ���ีเมล: ${adminUser.email}`
                : "เชื่อมต่ออีเมล Google"
            }
            aria-label="เชื่อมต่ออีเมล Google"
            className={`cover-btn ${adminUser?.email ? "!border-emerald-300 !text-emerald-200" : ""}`}
          >
            <Mail className="w-4 h-4" />
          </button>

          <button
            onClick={handleChangePassword}
            title="เปลี่ยนรหัสผ่าน"
            aria-label="เปลี่ยนรหัสผ่าน"
            className="cover-btn"
          >
            <Key className="w-4 h-4" />
          </button>

          <button
            onClick={handleLogout}
            aria-label="ออกจากระบบ"
            className="cover-btn"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </header>
  );
}
