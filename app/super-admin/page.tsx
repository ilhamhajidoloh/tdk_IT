"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Swal from "sweetalert2";
import { Plus, UserPlus } from "lucide-react";
import { useAuth } from "../lib/useAuth";
import ConsoleShell from "./components/ConsoleShell";
import OverviewSection from "./components/OverviewSection";
import SchoolsSection, { type SchoolFilter } from "./components/SchoolsSection";
import SchoolInspectorDrawer from "./components/SchoolInspectorDrawer";
import RequestsSection, { type RequestFilter } from "./components/RequestsSection";
import AdminsSection from "./components/AdminsSection";
import SchoolFormModal from "./components/SchoolFormModal";
import AdminFormModal from "./components/AdminFormModal";
import {
  DEFAULT_ENABLED_MODULES,
  type AdminUser,
  type ConsoleNavKey,
  type ConsoleSection,
  type EnabledModules,
  type School,
  type SchoolRequest,
} from "./components/types";

const SECTION_META: Record<ConsoleSection, { title: string; subtitle: string }> = {
  overview: {
    title: "ภาพรวมเครือข่าย",
    subtitle: "สถานะโรงเรียนและงานที่ต้องดำเนินการ",
  },
  schools: {
    title: "โรงเรียนในระบบ",
    subtitle: "จัดการข้อมูล 3 ภาษา โมดูล และสถานะการใช้งาน",
  },
  requests: {
    title: "คำขออนุมัติ",
    subtitle: "ตรวจสอบและพิจารณาคำขอเพิ่มโรงเรียนใหม่",
  },
  admins: {
    title: "ผู้ดูแลระบบ",
    subtitle: "จัดการบัญชีแอดมินประจำแต่ละสถานศึกษา",
  },
};

function SuperAdminConsoleContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, logout } = useAuth();

  const tabParam = searchParams.get("tab");
  const activeSection: ConsoleSection =
    tabParam === "schools" ||
    tabParam === "requests" ||
    tabParam === "admins" ||
    tabParam === "overview"
      ? tabParam
      : "overview";

  const [schools, setSchools] = useState<School[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [schoolRequests, setSchoolRequests] = useState<SchoolRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters & Selection
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState<SchoolFilter>("all");
  const [requestSearch, setRequestSearch] = useState("");
  const [requestFilter, setRequestFilter] = useState<RequestFilter>("all");
  const [adminSearch, setAdminSearch] = useState("");
  const [copiedSubdomain, setCopiedSubdomain] = useState<string | null>(null);
  const [inspectedSchoolId, setInspectedSchoolId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [togglingModuleKey, setTogglingModuleKey] = useState<string | null>(null);

  // Modals
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);

  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [adminModalDefaults, setAdminModalDefaults] = useState<{
    schoolId?: string;
    username?: string;
    email?: string;
  }>({});

  // Apply super_admin role token
  useEffect(() => {
    document.documentElement.setAttribute("data-role", "super_admin");
    return () => {
      document.documentElement.setAttribute("data-role", "teacher");
    };
  }, []);

  // Auth guard
  useEffect(() => {
    if (loading) return;
    if (!user || user.role !== "super_admin") {
      router.push("/?superAdminLogin=1");
    }
  }, [user, loading, router]);

  // Data fetching
  const fetchSchools = useCallback(async () => {
    try {
      const res = await fetch("/api/super-admin/schools");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setSchools(data);
      }
    } catch (err) {
      console.error("Error fetching schools:", err);
    }
  }, []);

  const fetchAdmins = useCallback(async () => {
    try {
      const res = await fetch("/api/super-admin/admins");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setAdmins(data);
      }
    } catch (err) {
      console.error("Error fetching admins:", err);
    }
  }, []);

  const fetchSchoolRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/super-admin/school-requests");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setSchoolRequests(data);
      }
    } catch (err) {
      console.error("Error fetching school requests:", err);
    }
  }, []);

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([fetchSchools(), fetchAdmins(), fetchSchoolRequests()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchSchools, fetchAdmins, fetchSchoolRequests]);

  useEffect(() => {
    if (user?.role !== "super_admin") return;
    let cancelled = false;
    (async () => {
      try {
        await Promise.all([fetchSchools(), fetchAdmins(), fetchSchoolRequests()]);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, fetchSchools, fetchAdmins, fetchSchoolRequests]);

  // Derived values
  const inspectedSchool = useMemo(
    () => schools.find((s) => s.id === inspectedSchoolId) || null,
    [schools, inspectedSchoolId]
  );
  const schoolAdminsCount = useMemo(
    () => admins.filter((a) => a.role === "admin").length,
    [admins]
  );
  const pendingRequestsCount = useMemo(
    () => schoolRequests.filter((r) => r.status === "pending").length,
    [schoolRequests]
  );

  // Navigation handler
  const handleSelectNav = (nav: ConsoleNavKey) => {
    if (nav === "profile") {
      router.push("/super-admin/profile");
      return;
    }
    router.replace(`/super-admin?tab=${nav}`, { scroll: false });
  };

  const handleOverviewNavigate = (section: ConsoleSection, presetFilter?: string) => {
    if (section === "schools" && presetFilter) {
      setSchoolFilter(presetFilter as SchoolFilter);
    }
    if (section === "requests" && presetFilter) {
      setRequestFilter(presetFilter as RequestFilter);
    }
    handleSelectNav(section);
  };

  // Actions
  const copySubdomain = (sub: string) => {
    navigator.clipboard.writeText(`?school=${sub}`);
    setCopiedSubdomain(sub);
    setTimeout(() => setCopiedSubdomain(null), 1800);
  };

  const openAddSchoolModal = () => {
    setEditingSchool(null);
    setIsSchoolModalOpen(true);
  };

  const openEditSchoolModal = (school: School) => {
    setEditingSchool(school);
    setIsSchoolModalOpen(true);
  };

  const openAddAdminModal = (
    targetSchoolId?: string,
    defaultUsername?: string,
    defaultEmail?: string
  ) => {
    setEditingAdmin(null);
    setAdminModalDefaults({
      schoolId: targetSchoolId,
      username: defaultUsername,
      email: defaultEmail,
    });
    setIsAdminModalOpen(true);
  };

  const openEditAdminModal = (admin: AdminUser) => {
    setEditingAdmin(admin);
    setAdminModalDefaults({});
    setIsAdminModalOpen(true);
  };

  const handleSchoolSaved = async (createdSchool?: {
    id: string;
    name: string;
    subdomain: string;
    email?: string | null;
  }) => {
    await fetchSchools();
    if (createdSchool) {
      const createAdminConfirm = await Swal.fire({
        icon: "success",
        title: "สร้างโรงเรียนสำเร็จ",
        html: `โรงเรียน <strong>${createdSchool.name}</strong> ถูกเพิ่มเข้าสู่ระบบแล้ว<br/><br/><strong>ต้องการสร้างบัญชีแอดมินสำหรับโรงเรียนนี้เลยหรือไม่?</strong>`,
        showCancelButton: true,
        confirmButtonText: "สร้างบัญชี Admin ทันที",
        cancelButtonText: "ไว้สร้างภายหลัง",
        confirmButtonColor: "var(--primary)",
        cancelButtonColor: "#64748b",
      });
      if (createAdminConfirm.isConfirmed) {
        openAddAdminModal(
          createdSchool.id,
          `admin_${createdSchool.subdomain}`,
          createdSchool.email || ""
        );
      }
    } else {
      Swal.fire({
        icon: "success",
        title: "อัปเดตโรงเรียนสำเร็จ",
        timer: 1400,
        showConfirmButton: false,
      });
    }
  };

  const handleToggleSchoolActive = async (school: School) => {
    const actionText = school.is_active ? "ปิดใช้งาน" : "เปิดใช้งาน";
    const result = await Swal.fire({
      title: `ยืนยันการ${actionText}?`,
      text: `ต้องการ${actionText}โรงเรียน "${school.name}" หรือไม่`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ยืนยัน",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: school.is_active ? "var(--destructive)" : "var(--success)",
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/super-admin/schools/${school.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !school.is_active }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "ไม่สามารถเปลี่ยนสถานะได้");
      }
      await fetchSchools();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "ไม่สามารถเปลี่ยนสถานะได้";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    }
  };

  const handleToggleSchoolModule = async (
    school: School,
    key: keyof EnabledModules,
    nextValue: boolean
  ) => {
    const nextModules: EnabledModules = {
      ...DEFAULT_ENABLED_MODULES,
      ...(school.enabled_modules || {}),
      [key]: nextValue,
    };
    setTogglingModuleKey(`${school.id}:${key}`);
    // Optimistic update
    setSchools((prev) =>
      prev.map((s) => (s.id === school.id ? { ...s, enabled_modules: nextModules } : s))
    );
    try {
      const res = await fetch(`/api/super-admin/schools/${school.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled_modules: nextModules }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "ไม่สามารถอัปเดตโมดูลได้");
      }
    } catch (err: unknown) {
      await fetchSchools();
      const msg = err instanceof Error ? err.message : "ไม่สามารถอัปเดตโมดูลได้";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    } finally {
      setTogglingModuleKey(null);
    }
  };

  const handleDeleteSchool = async (school: School) => {
    if (!school.deletion_requested) return;
    const result = await Swal.fire({
      title: `ลบโรงเรียน "${school.name}" ถาวร?`,
      html: `<p class="text-sm text-slate-600 dark:text-slate-400">การดำเนินการนี้<strong>ไม่สามารถย้อนกลับได้</strong><br/>ข้อมูลนักเรียน ครู คะแนน และข้อมูลทั้งหมดจะถูกลบอย่างถาวร</p>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ยืนยัน ลบถาวร",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)",
      cancelButtonColor: "#64748b",
      input: "text",
      inputLabel: `พิมพ์ชื่อโรงเรียน "${school.name}" เพื่อยืนยัน`,
      inputPlaceholder: school.name,
      inputValidator: (value) => {
        if (value !== school.name) return "ชื่อโรงเรียนไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง";
      },
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/super-admin/schools/${school.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ไม่สามารถลบได้");
      setInspectedSchoolId(null);
      Swal.fire({
        icon: "success",
        title: "ลบโรงเรียนสำเร็จ",
        text: data.message,
        timer: 1800,
        showConfirmButton: false,
      });
      await Promise.all([fetchSchools(), fetchAdmins()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "ไม่สามารถลบได้";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    }
  };

  const handleDeleteAdmin = async (admin: AdminUser) => {
    if (admin.role === "super_admin") {
      Swal.fire("ไม่อนุญาต", "ไม่สามารถลบบัญชี Super Admin ได้", "warning");
      return;
    }
    const result = await Swal.fire({
      title: "ลบผู้ดูแลระบบนี้?",
      text: `ต้องการลบแอดมิน "${admin.username}" ของโรงเรียน ${admin.school_name || ""} ใช่หรือไม่`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบข้อมูล",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "var(--destructive)",
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/super-admin/admins/${admin.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "ลบแอดมินไม่สำเร็จ");
      }
      Swal.fire({
        icon: "success",
        title: "ลบผู้ดูแลระบบเรียบร้อย",
        timer: 1200,
        showConfirmButton: false,
      });
      fetchAdmins();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "ลบแอดมินไม่สำเร็จ";
      Swal.fire("ข้อผิดพลาด", msg, "error");
    }
  };

  const handleReviewSchoolRequest = async (
    request: SchoolRequest,
    status: "approved" | "denied"
  ) => {
    const result = await Swal.fire({
      title: status === "approved" ? "อนุมัติคำขอสร้างโรงเรียน?" : "ไม่อนุมัติคำขอนี้?",
      text: `${request.school_name} (${request.subdomain})`,
      icon: status === "approved" ? "question" : "warning",
      input: status === "denied" ? "textarea" : undefined,
      inputLabel: status === "denied" ? "หมายเหตุถึงผู้ส่งคำขอ (ไม่บังคับ)" : undefined,
      inputPlaceholder: status === "denied" ? "ระบุเหตุผลหรือข้อเสนอแนะ" : undefined,
      showCancelButton: true,
      confirmButtonText: status === "approved" ? "อนุมัติ" : "ไม่อนุมัติ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: status === "approved" ? "var(--success)" : "var(--destructive)",
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/super-admin/school-requests/${request.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          review_note: status === "denied" ? result.value || null : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ไม่สามารถดำเนินการกับคำขอได้");

      await Promise.all([fetchSchoolRequests(), fetchSchools()]);

      if (status === "approved" && data.school) {
        const createAdminConfirm = await Swal.fire({
          icon: "success",
          title: "อนุมัติคำขอสำเร็จ",
          html: `โรงเรียน <strong>${data.school.name}</strong> ถูกสร้างเข้าสู่ระบบแล้ว<br/><br/><strong>ต้องการสร้างบัญชีแอดมินสำหรับโรงเรียนนี้ตอนนี้เลยหรือไม่?</strong>`,
          showCancelButton: true,
          confirmButtonText: "สร้างบัญชี Admin ทันที",
          cancelButtonText: "ไว้สร้างภายหลัง",
          confirmButtonColor: "var(--primary)",
          cancelButtonColor: "#64748b",
        });
        if (createAdminConfirm.isConfirmed) {
          openAddAdminModal(
            data.school.id,
            `admin_${data.school.subdomain}`,
            request.requester_email || ""
          );
        }
      } else {
        Swal.fire({
          icon: "success",
          title: "บันทึกการไม่อนุมัติแล้ว",
          timer: 1400,
          showConfirmButton: false,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "ไม่สามารถดำเนินการกับคำขอได้";
      Swal.fire("เกิดข้อผิดพลาด", msg, "error");
    }
  };

  if (loading || !user || loadingData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-600 border-t-transparent dark:border-teal-400" />
          <span className="font-mono text-xs text-muted-foreground">
            กำลังโหลด Control Plane...
          </span>
        </div>
      </div>
    );
  }

  const meta = SECTION_META[activeSection];
  const primaryAction =
    activeSection === "admins" ? (
      <button
        type="button"
        onClick={() => openAddAdminModal()}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-semibold text-background transition-opacity hover:opacity-90"
      >
        <UserPlus className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">เพิ่มแอดมิน</span>
      </button>
    ) : activeSection === "schools" || activeSection === "overview" ? (
      <button
        type="button"
        onClick={openAddSchoolModal}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-semibold text-background transition-opacity hover:opacity-90"
      >
        <Plus className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">เพิ่มโรงเรียน</span>
      </button>
    ) : null;

  return (
    <>
      <ConsoleShell
        activeNav={activeSection}
        onSelectNav={handleSelectNav}
        title={meta.title}
        subtitle={meta.subtitle}
        username={user.username}
        counts={{
          schools: schools.length,
          pendingRequests: pendingRequestsCount,
          admins: schoolAdminsCount,
        }}
        onRefresh={() => void handleManualRefresh()}
        isRefreshing={isRefreshing}
        onLogout={logout}
        primaryAction={primaryAction}
      >
        {activeSection === "overview" && (
          <OverviewSection
            schools={schools}
            admins={admins}
            requests={schoolRequests}
            onNavigate={handleOverviewNavigate}
            onInspectSchool={(s) => setInspectedSchoolId(s.id)}
            onAddAdminForSchool={(schoolId) => openAddAdminModal(schoolId)}
            onDeleteSchool={handleDeleteSchool}
            onSelectRequest={(reqId) => {
              setSelectedRequestId(reqId);
              setRequestFilter("pending");
              handleSelectNav("requests");
            }}
          />
        )}

        {activeSection === "schools" && (
          <SchoolsSection
            schools={schools}
            admins={admins}
            searchQuery={schoolSearch}
            onSearchChange={setSchoolSearch}
            filter={schoolFilter}
            onFilterChange={setSchoolFilter}
            selectedSchoolId={inspectedSchoolId}
            copiedSubdomain={copiedSubdomain}
            onCopySubdomain={copySubdomain}
            onSelectSchool={(s) => setInspectedSchoolId(s.id)}
            onAddSchool={openAddSchoolModal}
          />
        )}

        {activeSection === "requests" && (
          <RequestsSection
            requests={schoolRequests}
            searchQuery={requestSearch}
            onSearchChange={setRequestSearch}
            filter={requestFilter}
            onFilterChange={setRequestFilter}
            selectedRequestId={selectedRequestId}
            onSelectRequest={setSelectedRequestId}
            onReview={handleReviewSchoolRequest}
          />
        )}

        {activeSection === "admins" && (
          <AdminsSection
            admins={admins}
            schools={schools}
            searchQuery={adminSearch}
            onSearchChange={setAdminSearch}
            onEditAdmin={openEditAdminModal}
            onDeleteAdmin={handleDeleteAdmin}
            onInspectSchool={(s) => setInspectedSchoolId(s.id)}
          />
        )}
      </ConsoleShell>

      {/* Right Slide-over School Inspector */}
      <SchoolInspectorDrawer
        school={inspectedSchool}
        admins={admins}
        copiedSubdomain={copiedSubdomain}
        togglingModuleKey={togglingModuleKey}
        onClose={() => setInspectedSchoolId(null)}
        onCopySubdomain={copySubdomain}
        onEditSchool={openEditSchoolModal}
        onToggleActive={handleToggleSchoolActive}
        onToggleModule={handleToggleSchoolModule}
        onDeleteSchool={handleDeleteSchool}
        onAddAdmin={(schoolId) => openAddAdminModal(schoolId)}
        onEditAdmin={openEditAdminModal}
        onDeleteAdmin={handleDeleteAdmin}
      />

      {/* Modals */}
      {isSchoolModalOpen && (
        <SchoolFormModal
          key={editingSchool?.id ?? "new-school"}
          open={isSchoolModalOpen}
          editingSchool={editingSchool}
          onClose={() => setIsSchoolModalOpen(false)}
          onSaved={handleSchoolSaved}
        />
      )}

      {isAdminModalOpen && (
        <AdminFormModal
          key={editingAdmin?.id ?? `new-admin-${adminModalDefaults.schoolId ?? ""}`}
          open={isAdminModalOpen}
          editingAdmin={editingAdmin}
          schools={schools}
          defaultSchoolId={adminModalDefaults.schoolId}
          defaultUsername={adminModalDefaults.username}
          defaultEmail={adminModalDefaults.email}
          onClose={() => setIsAdminModalOpen(false)}
          onSaved={() => void fetchAdmins()}
        />
      )}
    </>
  );
}

export default function SuperAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-600 border-t-transparent dark:border-teal-400" />
        </div>
      }
    >
      <SuperAdminConsoleContent />
    </Suspense>
  );
}
