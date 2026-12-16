"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { Check, Copy, Globe, Key, Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "../../lib/useAuth";
import ConsoleShell from "../components/ConsoleShell";
import { openSocialLinkDialog } from "../components/socialLinkHelper";
import type { ConsoleNavKey } from "../components/types";

interface DBUser {
  id: string;
  username: string;
  role: string;
  email?: string | null;
  school_id?: string | null;
  school_name?: string | null;
  subdomain?: string | null;
  created_at?: string;
}

export default function SuperAdminProfilePage() {
  const { user, loading, logout, token, update } = useAuth();
  const router = useRouter();

  const [profileData, setProfileData] = useState<DBUser | null>(null);
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-role", "super_admin");
    return () => {
      document.documentElement.setAttribute("data-role", "teacher");
    };
  }, []);

  const loadProfile = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setProfileData(data);
        setEmail(data.email || "");
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  }, [token]);

  useEffect(() => {
    if (loading) return;
    if (!user || user.role !== "super_admin") {
      router.push("/?superAdminLogin=1");
      return;
    }
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!cancelled && response.ok) {
          const data = await response.json();
          setProfileData(data);
          setEmail(data.email || "");
        }
      } catch (error) {
        console.error("Error loading profile:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, loading, router, token]);

  const handleSelectNav = (nav: ConsoleNavKey) => {
    if (nav === "profile") return;
    router.push(`/super-admin?tab=${nav}`);
  };

  const handleCopyId = () => {
    if (!user?.id) return;
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      Swal.fire("ข้อผิดพลาด", "กรุณากรอกอีเมล", "error");
      return;
    }
    setIsUpdatingEmail(true);
    try {
      const response = await fetch("/api/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: email.trim() }),
      });
      const result = await response.json();
      if (response.ok) {
        if (update) await update();
        Swal.fire({
          icon: "success",
          title: "อัปเดตอีเมลเรียบร้อย",
          timer: 1400,
          showConfirmButton: false,
        });
        void loadProfile();
      } else {
        Swal.fire("ข้อผิดพลาด", result.error || "ไม่สามารถอัปเดตอีเมลได้", "error");
      }
    } catch {
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      Swal.fire("ข้อผิดพลาด", "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      Swal.fire("ข้อผิดพลาด", "รหัสผ่านไม่ตรงกัน", "error");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const response = await fetch("/api/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword }),
      });
      const result = await response.json();
      if (response.ok) {
        Swal.fire({
          icon: "success",
          title: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว",
          timer: 1500,
          showConfirmButton: false,
        });
        setNewPassword("");
        setConfirmPassword("");
      } else {
        Swal.fire("ข้อผิดพลาด", result.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้", "error");
      }
    } catch {
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "ออกจากระบบ?",
      text: "คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ Super Admin?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ออกจากระบบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)",
    });
    if (result.isConfirmed) {
      await logout();
      router.push("/login");
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-600 border-t-transparent dark:border-teal-400" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-subtle-foreground focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:focus:border-teal-400";

  return (
    <ConsoleShell
      activeNav="profile"
      onSelectNav={handleSelectNav}
      title="บัญชีและความปลอดภัย"
      subtitle="จัดการข้อมูลติดต่อ การผูกโซเชียล และรหัสผ่าน"
      username={user.username}
      onLogout={handleLogout}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Compact Identity Header */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700/10 text-lg font-bold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
              {user.username?.charAt(0).toUpperCase() || "S"}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-mono text-lg font-bold text-foreground">
                  {user.username}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Super Admin
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                ขอบเขตสิทธิ์: ทุกโรงเรียนในแพลตฟอร์ม TDK IT
                {profileData?.email ? ` · ${profileData.email}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyId}
            title="คัดลอก User ID"
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:self-center"
          >
            <span>ID: {user.id.slice(0, 8)}…</span>
            {copiedId ? (
              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </section>

        {/* Settings Stack */}
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {/* Email Section */}
          <form
            onSubmit={handleUpdateEmail}
            className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-12 sm:p-6"
          >
            <div className="sm:col-span-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span>อีเมลติดต่อ</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                ใช้สำหรับรับการแจ้งเตือนและกู้คืนการเข้าถึงบัญชี
              </p>
            </div>
            <div className="space-y-3 sm:col-span-7">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@school.ac.th"
                className={inputClass}
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdatingEmail}
                  className="rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {isUpdatingEmail ? "กำลังบันทึก..." : "บันทึกอีเมล"}
                </button>
              </div>
            </div>
          </form>

          {/* Social Account Linking */}
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-12 sm:p-6">
            <div className="sm:col-span-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span>บัญชีโซเชียล</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                เข้าสู่ระบบอย่างรวดเร็วผ่าน Google, LINE หรือ Facebook
              </p>
            </div>
            <div className="flex flex-col justify-between gap-3 sm:col-span-7">
              <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm">
                <div className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">
                    สถานะปัจจุบัน
                  </span>
                  <span className="block truncate font-medium text-foreground">
                    {user.email ? `เชื่อมต่อด้วย ${user.email}` : "ยังไม่ได้เชื่อมต่อบัญชีโซเชียล"}
                  </span>
                </div>
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    user.email ? "bg-emerald-500" : "bg-zinc-400"
                  }`}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void openSocialLinkDialog(user.email)}
                  className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  {user.email ? "จัดการ / ยกเลิกการเชื่อมต่อ" : "เชื่อมต่อบัญชีโซเชียล"}
                </button>
              </div>
            </div>
          </div>

          {/* Password Security */}
          <form
            onSubmit={handleUpdatePassword}
            className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-12 sm:p-6"
          >
            <div className="sm:col-span-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Key className="h-4 w-4 text-muted-foreground" />
                <span>เปลี่ยนรหัสผ่าน</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                กำหนดรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษรเพื่อความปลอดภัยของระบบ
              </p>
            </div>
            <div className="space-y-3 sm:col-span-7">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  รหัสผ่านใหม่
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านใหม่"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  ยืนยันรหัสผ่านใหม่
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {isUpdatingPassword ? "กำลังเปลี่ยนรหัสผ่าน..." : "อัปเดตรหัสผ่าน"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </ConsoleShell>
  );
}
