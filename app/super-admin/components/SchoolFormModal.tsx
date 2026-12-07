"use client";

import { useRef, useState } from "react";
import Swal from "sweetalert2";
import { Upload, X } from "lucide-react";
import { slugify, generateSubdomain } from "../../lib/format";
import { getSchoolLogoUrl } from "../../components/SchoolBrand";
import {
  DEFAULT_ENABLED_MODULES,
  MODULE_DEFINITIONS,
  type EnabledModules,
  type School,
} from "./types";

interface SchoolFormModalProps {
  open: boolean;
  editingSchool: School | null;
  onClose: () => void;
  onSaved: (createdSchool?: { id: string; name: string; subdomain: string; email?: string | null }) => void;
}

type ModalTab = "identity" | "contact" | "modules";

export default function SchoolFormModal({
  open,
  editingSchool,
  onClose,
  onSaved,
}: SchoolFormModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>("identity");
  const [saving, setSaving] = useState(false);

  const [schoolName, setSchoolName] = useState(editingSchool?.name || "");
  const [schoolNameEn, setSchoolNameEn] = useState(editingSchool?.name_en || "");
  const [schoolNameJawi, setSchoolNameJawi] = useState(editingSchool?.name_jawi || "");
  const [schoolVillageThai, setSchoolVillageThai] = useState(editingSchool?.village_thai || "");
  const [schoolVillageRumi, setSchoolVillageRumi] = useState(editingSchool?.village_rumi || "");
  const [schoolVillageJawi, setSchoolVillageJawi] = useState(editingSchool?.village_jawi || "");
  const [schoolSubdomain, setSchoolSubdomain] = useState(editingSchool?.subdomain || "");
  const [schoolLogoUrl, setSchoolLogoUrl] = useState(editingSchool?.logo_url || "");
  const [schoolLogoDriveFileId, setSchoolLogoDriveFileId] = useState(editingSchool?.logo_drive_file_id || "");
  const [logoPreview, setLogoPreview] = useState("");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [schoolAddress, setSchoolAddress] = useState(editingSchool?.address || "");
  const [schoolPhone, setSchoolPhone] = useState(editingSchool?.phone || "");
  const [schoolEmail, setSchoolEmail] = useState(editingSchool?.email || "");
  const [enabledModules, setEnabledModules] = useState<EnabledModules>(
    editingSchool?.enabled_modules
      ? { ...DEFAULT_ENABLED_MODULES, ...editingSchool.enabled_modules }
      : DEFAULT_ENABLED_MODULES
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoUploadPromiseRef = useRef<Promise<{ fileId: string; logoUrl: string } | null> | null>(null);

  if (!open) return null;

  const handleSchoolNameEnChange = (val: string) => {
    setSchoolNameEn(val);
    if (!schoolSubdomain || schoolSubdomain === slugify(schoolNameEn)) {
      setSchoolSubdomain(slugify(val));
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
    if (!validTypes.includes(file.type)) {
      Swal.fire("ไฟล์ไม่ถูกต้อง", "กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP, SVG)", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      Swal.fire("ไฟล์ใหญ่เกินไป", "ขนาดสูงสุด 5MB", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    setIsUploadingLogo(true);
    const promise = (async () => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/super-admin/schools/upload-logo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload logo");
      const uploadedUrl =
        data.url || data.logo_url || `/api/public/schools/logo/${data.fileId}`;
      setSchoolLogoDriveFileId(data.fileId);
      setSchoolLogoUrl(uploadedUrl);
      setLogoPreview(uploadedUrl);
      return { fileId: data.fileId as string, logoUrl: uploadedUrl as string };
    })();

    logoUploadPromiseRef.current = promise;
    try {
      await promise;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "ไม่สามารถอัปโหลดโลโก้ได้";
      Swal.fire("เกิดข้อผิดพลาด", msg, "error");
      setLogoPreview("");
    } finally {
      setIsUploadingLogo(false);
      logoUploadPromiseRef.current = null;
    }
  };

  const handleRemoveLogo = () => {
    setSchoolLogoDriveFileId("");
    setSchoolLogoUrl("");
    setLogoPreview("");
    logoUploadPromiseRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSubdomain = generateSubdomain(schoolSubdomain, schoolNameEn, schoolName);
    if (!schoolName.trim() || !finalSubdomain) {
      setActiveTab("identity");
      Swal.fire(
        "ข้อผิดพลาด",
        "กรุณากรอกชื่อโรงเรียน และ Subdomain หรือชื่อภาษาอังกฤษ",
        "error"
      );
      return;
    }

    setSaving(true);
    try {
      let currentDriveId = schoolLogoDriveFileId.trim() || null;
      let currentLogoUrl = schoolLogoUrl.trim() || null;

      if (logoUploadPromiseRef.current) {
        try {
          const uploadRes = await logoUploadPromiseRef.current;
          if (uploadRes) {
            currentDriveId = uploadRes.fileId;
            currentLogoUrl = uploadRes.logoUrl;
          }
        } catch (uploadErr) {
          console.error("In-flight logo upload failed before save:", uploadErr);
        }
      }

      if (!currentLogoUrl && currentDriveId) {
        currentLogoUrl = `/api/public/schools/logo/${currentDriveId}`;
      }

      const url = editingSchool
        ? `/api/super-admin/schools/${editingSchool.id}`
        : "/api/super-admin/schools";
      const method = editingSchool ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: schoolName.trim(),
          name_en: schoolNameEn.trim() || null,
          name_jawi: schoolNameJawi.trim() || null,
          village_thai: schoolVillageThai.trim() || null,
          village_rumi: schoolVillageRumi.trim() || null,
          village_jawi: schoolVillageJawi.trim() || null,
          subdomain: finalSubdomain,
          logo_url: currentLogoUrl,
          logo_drive_file_id: currentDriveId,
          address: schoolAddress.trim() || null,
          phone: schoolPhone.trim() || null,
          email: schoolEmail.trim() || null,
          enabled_modules: enabledModules,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เกิดข้อผิดพลาดในการบันทึก");

      onClose();
      onSaved(
        !editingSchool && data.id
          ? { id: data.id, name: data.name, subdomain: data.subdomain, email: data.email }
          : undefined
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึก";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle-foreground focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:focus:border-teal-400";
  const labelClass = "mb-1.5 block text-xs font-semibold text-foreground";

  const tabs: { key: ModalTab; label: string }[] = [
    { key: "identity", label: "ข้อมูลพื้นฐาน & 3 ภาษา" },
    { key: "contact", label: "โลโก้ & การติดต่อ" },
    { key: "modules", label: "โมดูลระบบ" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {editingSchool ? "แก้ไขข้อมูลโรงเรียน" : "เพิ่มโรงเรียนใหม่"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              กำหนดอัตลักษณ์ 3 ภาษา ช่องทางติดต่อ และสิทธิ์โมดูล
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

        {/* Section Tabs */}
        <div className="flex border-b border-border bg-muted/30 px-5">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "border-teal-600 text-foreground dark:border-teal-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {activeTab === "identity" && (
              <>
                <div>
                  <label className={labelClass}>ชื่อโรงเรียน (ภาษาไทย) *</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="เช่น โรงเรียนบ้านนาวิทยา"
                    className={inputClass}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>ชื่อโรงเรียน (มลายูรูมี / อังกฤษ)</label>
                    <input
                      type="text"
                      value={schoolNameEn}
                      onChange={(e) => handleSchoolNameEnChange(e.target.value)}
                      placeholder="Contoh: Sekolah Bannawittaya"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>ชื่อโรงเรียน (มลายูยาวี)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={schoolNameJawi}
                      onChange={(e) => setSchoolNameJawi(e.target.value)}
                      placeholder="چونتوه: سکوله بناويتايا"
                      className={`${inputClass} font-arabic`}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Subdomain (ถ้าปล่อยว่างจะสร้างจากชื่อภาษาอังกฤษอัตโนมัติ)
                  </label>
                  <div className="flex items-center rounded-lg border border-border bg-background focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
                    <span className="border-r border-border bg-muted/50 px-3 py-2 font-mono text-xs text-muted-foreground">
                      ?school=
                    </span>
                    <input
                      type="text"
                      value={schoolSubdomain}
                      onChange={(e) => setSchoolSubdomain(e.target.value)}
                      placeholder="bannawittaya"
                      className="w-full bg-transparent px-3 py-2 font-mono text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none"
                    />
                  </div>
                </div>

                {/* Village Name 3 Languages */}
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3.5">
                  <p className="text-xs font-semibold text-foreground">
                    ชื่อหมู่บ้าน 3 ภาษา (สำหรับใบเกรดปีการศึกษา ปอ.6)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        ภาษาไทย
                      </label>
                      <input
                        type="text"
                        value={schoolVillageThai}
                        onChange={(e) => setSchoolVillageThai(e.target.value)}
                        placeholder="บ้านนา"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        มลายูรูมี
                      </label>
                      <input
                        type="text"
                        value={schoolVillageRumi}
                        onChange={(e) => setSchoolVillageRumi(e.target.value)}
                        placeholder="Kg. Banna"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        มลายูยาวี
                      </label>
                      <input
                        type="text"
                        dir="rtl"
                        value={schoolVillageJawi}
                        onChange={(e) => setSchoolVillageJawi(e.target.value)}
                        placeholder="کامڤوڠ بنا"
                        className={`${inputClass} font-arabic`}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === "contact" && (
              <>
                <div>
                  <label className={labelClass}>โลโก้สถานศึกษา</label>
                  <div className="flex items-center gap-4">
                    {(logoPreview || schoolLogoDriveFileId || schoolLogoUrl) ? (
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-white p-1">
                        <img
                          src={
                            logoPreview ||
                            getSchoolLogoUrl(schoolLogoDriveFileId, schoolLogoUrl)
                          }
                          alt="Logo Preview"
                          className="h-full w-full rounded-lg object-cover"
                          onError={(e) => {
                            e.currentTarget.src = "/logo.jpg";
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="absolute right-1 top-1 rounded-full bg-rose-600 p-1 text-white hover:bg-rose-700"
                          title="ลบโลโก้"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 text-xs text-subtle-foreground">
                        ไม่มีโลโก้
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleLogoUpload}
                        className="hidden"
                        disabled={isUploadingLogo}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingLogo}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {isUploadingLogo ? "กำลังอัปโหลดโลโก้..." : "อัปโหลดไฟล์โลโก้"}
                        </span>
                      </button>
                      <p className="text-[11px] text-muted-foreground">
                        รองรับ JPG, PNG, WebP, SVG ขนาดไม่เกิน 5MB
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>เบอร์โทรศัพท์</label>
                    <input
                      type="text"
                      value={schoolPhone}
                      onChange={(e) => setSchoolPhone(e.target.value)}
                      placeholder="073-XXX-XXX"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>อีเมลติดต่อ</label>
                    <input
                      type="email"
                      value={schoolEmail}
                      onChange={(e) => setSchoolEmail(e.target.value)}
                      placeholder="contact@school.ac.th"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>ที่อยู่สถานศึกษา</label>
                  <textarea
                    value={schoolAddress}
                    onChange={(e) => setSchoolAddress(e.target.value)}
                    placeholder="ระบุที่ตั้ง ตำบล อำเภอ จังหวัด..."
                    rows={3}
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {activeTab === "modules" && (
              <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
                {MODULE_DEFINITIONS.map((mod) => {
                  const isChecked = enabledModules[mod.key] !== false;
                  return (
                    <label
                      key={mod.key}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{mod.label}</p>
                        <p className="text-xs text-muted-foreground">{mod.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          setEnabledModules((prev) => ({
                            ...prev,
                            [mod.key]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-border accent-teal-600"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving || isUploadingLogo}
              className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
            >
              {saving || isUploadingLogo ? (
                <span>กำลังบันทึก...</span>
              ) : (
                <span>{editingSchool ? "บันทึกการแก้ไข" : "สร้างโรงเรียน"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
