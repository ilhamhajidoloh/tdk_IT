"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../lib/useAuth";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { ArrowLeft, User, Mail, Lock, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "../components/ui";
import { DBUser } from "../components/types";

export default function AdminProfilePage() {
  const { user, loading, logout, token, update } = useAuth();
  const router = useRouter();
  const [profileData, setProfileData] = useState<DBUser | null>(null);
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      router.push("/login");
      return;
    }
    if (user.role === "super_admin") {
      router.replace("/super-admin/profile");
      return;
    }
    loadProfile();
  }, [user, loading, router, token]);

  const loadProfile = async () => {
    if (!token) return;
    try {
      const response = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setProfileData(data);
        setEmail(data.email || "");
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  const handleUpdateEmail = async () => {
    if (!email.trim()) {
      Swal.fire("ข้อผิดพลาด", "กรุณากรอกอีเมล", "error");
      return;
    }

    setIsUpdating(true);
    try {
      const response = await fetch("/api/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ email })
      });

      const result = await response.json();

      if (response.ok) {
        await update();
        Swal.fire("สำเร็จ!", "อัปเดตอีเมลเรียบร้อยแล้ว", "success");
        loadProfile();
      } else {
        Swal.fire("ข้อผิดพลาด", result.error || "ไม่สามารถอัปเดตอีเมลได้", "error");
      }
    } catch (error) {
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Swal.fire("ข้อผิดพลาด", "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      Swal.fire("ข้อผิดพลาด", "รหัสผ่านไม่ตรงกัน", "error");
      return;
    }

    setIsUpdating(true);
    try {
      const response = await fetch("/api/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword })
      });

      const result = await response.json();

      if (response.ok) {
        Swal.fire("สำเร็จ!", "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "success");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        Swal.fire("ข้อผิดพลาด", result.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้", "error");
      }
    } catch (error) {
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "ออกจากระบบ?",
      text: "คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ออกจากระบบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)"
    });

    if (result.isConfirmed) {
      await logout();
      router.push("/login");
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">กำลังโหลด...</p>
        </div>
      </div>
    );
  }

  const profileBackPath = user.role === "super_admin" ? "/super-admin" : "/admin";
  const isSuperAdmin = user.role === "super_admin";

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink)]">
      {/* Header */}
      <header className="bg-[var(--surface-card)] border-b border-[var(--border-hairline)] sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => router.push(profileBackPath)}
            aria-label="ย้อนกลับ"
            className="!px-3"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">กลับ</span>
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-[var(--ink)] truncate">
              โปรไฟล์ของฉัน
            </h1>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              จัดการข้อมูลส่วนตัวและการตั้งค่าความปลอดภัย
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-6">
        {/* Profile Summary Card */}
        <section className="surface-card p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <div className="w-20 h-20 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] flex items-center justify-center shrink-0">
              <span className="text-3xl font-bold">
                {user.username?.charAt(0).toUpperCase() || "A"}
              </span>
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-2">
                <h2 className="text-2xl font-bold text-[var(--ink)] truncate">
                  {user.username}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {isSuperAdmin ? "ผู้ดูแลระบบสูงสุด" : "ผู้ดูแลระบบ"}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--status-ok-soft)] text-[var(--status-ok)] text-xs font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-ok)]" />
                  ใช้งานอยู่
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">ชื่อผู้ใช้</div>
                  <div className="text-sm font-semibold text-[var(--ink)] truncate">
                    {user.username}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">รหัสผู้ใช้</div>
                  <div className="text-sm font-mono font-semibold text-[var(--ink)] truncate">
                    {user.id}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
                  <div className="lbl mb-1">บทบาท</div>
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Account Information */}
          <section className="surface-card p-6">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[var(--ink)]">ข้อมูลบัญชี</h3>
            </div>
            <div className="space-y-4">
              <div>
                <div className="lbl mb-1.5">ชื่อผู้ใช้</div>
                <div className="px-3.5 py-2.5 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-sm font-medium text-[var(--ink)]">
                  {user.username}
                </div>
              </div>
              <div>
                <div className="lbl mb-1.5">รหัสผู้ใช้</div>
                <div className="px-3.5 py-2.5 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--ink-muted)]">
                  {user.id}
                </div>
              </div>
            </div>
          </section>

          {/* Email Settings */}
          <section className="surface-card p-6">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <Mail className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[var(--ink)]">อีเมล</h3>
            </div>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="admin-profile-email"
                  className="lbl mb-1.5 block"
                >
                  ที่อยู่อีเมล
                </label>
                <input
                  id="admin-profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                  placeholder="example@email.com"
                />
              </div>
              <Button
                variant="primary"
                fullWidth
                loading={isUpdating}
                onClick={handleUpdateEmail}
              >
                {isUpdating ? "กำลังบันทึก..." : "บันทึกอีเมล"}
              </Button>
            </div>
          </section>
        </div>

        {/* Password Section */}
        <section className="surface-card p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-[var(--ink)]">ความปลอดภัย</h3>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-profile-new-password"
                className="lbl mb-1.5 block"
              >
                รหัสผ่านใหม่
              </label>
              <input
                id="admin-profile-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                placeholder="อย่างน้อย 6 ตัวอักษร"
              />
            </div>
            <div>
              <label
                htmlFor="admin-profile-confirm-password"
                className="lbl mb-1.5 block"
              >
                ยืนยันรหัสผ่าน
              </label>
              <input
                id="admin-profile-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                placeholder="ยืนยันรหัสผ่านใหม่"
              />
            </div>
          </div>
          <div className="mt-5">
            <Button
              variant="primary"
              loading={isUpdating}
              onClick={handleUpdatePassword}
            >
              {isUpdating ? "กำลังบันทึก..." : "เปลี่ยนรหัสผ่าน"}
            </Button>
          </div>
        </section>

        {/* Logout Section */}
        <section className="surface-card p-6 border-[var(--status-danger)]/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[var(--status-danger)]">
                ออกจากระบบ
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                เมื่อคุณออกจากระบบ คุณจะต้องเข้าสู่ระบบอีกครั้งเพื่อใช้งานต่อ
              </p>
            </div>
            <Button
              variant="danger"
              icon={<LogOut className="w-4 h-4" />}
              onClick={handleLogout}
              className="shrink-0"
            >
              ออกจากระบบ
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
