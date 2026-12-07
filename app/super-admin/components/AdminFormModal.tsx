"use client";

import { useState } from "react";
import Swal from "sweetalert2";
import { X } from "lucide-react";
import type { AdminUser, School } from "./types";

interface AdminFormModalProps {
  open: boolean;
  editingAdmin: AdminUser | null;
  schools: School[];
  defaultSchoolId?: string;
  defaultUsername?: string;
  defaultEmail?: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function AdminFormModal({
  open,
  editingAdmin,
  schools,
  defaultSchoolId,
  defaultUsername,
  defaultEmail,
  onClose,
  onSaved,
}: AdminFormModalProps) {
  const [username, setUsername] = useState(
    editingAdmin ? editingAdmin.username || "" : defaultUsername || ""
  );
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState(
    editingAdmin ? editingAdmin.email || "" : defaultEmail || ""
  );
  const [schoolId, setSchoolId] = useState(
    editingAdmin
      ? editingAdmin.school_id || ""
      : defaultSchoolId || (schools.length > 0 ? schools[0].id : "")
  );
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || (!editingAdmin && !password.trim()) || !schoolId) {
      Swal.fire("ข้อผิดพลาด", "กรุณากรอก Username, Password และเลือกโรงเรียน", "error");
      return;
    }

    setSaving(true);
    try {
      const url = editingAdmin
        ? `/api/super-admin/admins/${editingAdmin.id}`
        : "/api/super-admin/admins";
      const method = editingAdmin ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim() || undefined,
          email: email.trim() || null,
          school_id: schoolId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เกิดข้อผิดพลาดในการบันทึกผู้ดูแลระบบ");

      onClose();
      Swal.fire({
        icon: "success",
        title: editingAdmin ? "อัปเดตข้อมูลแอดมินสำเร็จ" : "สร้างแอดมินสำเร็จ",
        text: "โรงเรียนพร้อมสำหรับการเข้าใช้งานแล้ว",
        timer: 1800,
        showConfirmButton: false,
      });
      onSaved();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกผู้ดูแลระบบ";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle-foreground focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:focus:border-teal-400";
  const labelClass = "mb-1.5 block text-xs font-semibold text-foreground";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {editingAdmin ? "แก้ไขแอดมินประจำโรงเรียน" : "เพิ่มแอดมินประจำโรงเรียน"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              กำหนดบัญชีและโรงเรียนที่รับผิดชอบ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className={labelClass}>สังกัดโรงเรียน *</label>
            <select
              value={schoolId}
              onChange={(e) => setSchoolId(e.target.value)}
              className={inputClass}
              required
            >
              <option value="" disabled>
                -- กรุณาเลือกโรงเรียน --
              </option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (?school={s.subdomain})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>ชื่อผู้ใช้ (Username) *</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="เช่น admin_bannawittaya"
              className={`${inputClass} font-mono`}
              required
            />
          </div>

          <div>
            <label className={labelClass}>
              {editingAdmin ? "รหัสผ่านใหม่ (ปล่อยว่างถ้าไม่เปลี่ยน)" : "รหัสผ่าน *"}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="อย่างน้อย 6 ตัวอักษร"
              className={inputClass}
              required={!editingAdmin}
            />
          </div>

          <div>
            <label className={labelClass}>อีเมลติดต่อ (ถ้ามี)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@school.ac.th"
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
            >
              {saving
                ? "กำลังบันทึก..."
                : editingAdmin
                ? "บันทึกการแก้ไข"
                : "สร้างบัญชีแอดมิน"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
