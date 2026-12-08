"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertTriangle, Eye, EyeOff, ShieldCheck, X } from "lucide-react";
import ModalPortal from "./ModalPortal";

export interface SuperAdminLinkState {
  email: string;
  provider: string;
  sig: string;
}

interface SuperAdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  initialError?: string;
  onClearError?: () => void;
  initialLinkState?: SuperAdminLinkState | null;
  onClearLinkState?: () => void;
}

const FIELD =
  "h-12 w-full rounded-lg border border-[#A9B5AF] dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 text-base font-medium text-[#14201B] dark:text-slate-100 placeholder:text-[#7a8780] dark:placeholder:text-slate-500 outline-none transition-colors focus:border-[#14201B] dark:focus:border-slate-300 focus:ring-2 focus:ring-[#14201B]/15 dark:focus:ring-slate-300/25";
const MUTED = "text-[#4A5751] dark:text-slate-400";

export default function SuperAdminLoginModal({
  open,
  onClose,
  initialError = "",
  onClearError,
  initialLinkState = null,
  onClearLinkState,
}: SuperAdminLoginModalProps) {
  const router = useRouter();
  const usernameId = useId();
  const passwordId = useId();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const errorMessage = submitError || initialError;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const triggerSocialLogin = (provider: "google" | "line" | "facebook") => {
    document.cookie = "oauth_login_scope=super_admin; path=/; max-age=600; SameSite=Lax";
    document.cookie = "oauth_school=; path=/; max-age=0; SameSite=Lax";
    signIn(provider, {
      callbackUrl: `/?superAdminLogin=1&${provider}=1`,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    onClearError?.();
    setSubmitting(true);

    try {
      if (initialLinkState) {
        const linkRes = await fetch("/api/auth/link-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: initialLinkState.email,
            provider: initialLinkState.provider,
            sig: initialLinkState.sig,
            username: username.trim(),
            role: "super_admin",
            password,
          }),
        });

        const linkData = await linkRes.json();
        if (!linkRes.ok) {
          throw new Error(linkData.error || "เกิดข้อผิดพลาดในการเชื่อมโยงบัญชี");
        }
      }

      const result = await signIn("credentials", {
        username: username.trim(),
        password,
        loginScope: "super_admin",
        redirect: false,
      });

      if (result?.error) {
        throw new Error(result.error);
      }

      const meRes = await fetch("/api/me");
      if (!meRes.ok) {
        throw new Error("ไม่พบบัญชีผู้ดูแลระบบสูงสุดในระบบ");
      }
      const user = await meRes.json();
      if (user.role !== "super_admin") {
        throw new Error("บัญชีนี้ไม่มีสิทธิ์เข้าถึงระบบผู้ดูแลระบบสูงสุด (Super Admin)");
      }

      router.push("/super-admin");
    } catch (err: unknown) {
      setSubmitting(false);
      setSubmitError(
        err instanceof Error
          ? err.message
          : "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง"
      );
    }
  };

  const socialBtn =
    "group flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#A9B5AF] dark:border-slate-600 bg-transparent text-sm font-semibold text-[#14201B] dark:text-slate-100 hover:bg-[#F2F5F3] dark:hover:bg-slate-800 transition-colors disabled:opacity-50";

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="super-admin-login-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !submitting) {
            onClose();
          }
        }}
      >
        <div className="w-full max-w-md rounded-2xl border border-[#DCE3DF] dark:border-slate-800 bg-white dark:bg-slate-950 p-6 sm:p-7 text-[#14201B] dark:text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#14201B] dark:bg-slate-100 text-white dark:text-slate-950">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="super-admin-login-title"
                  className="font-serif-thai text-xl font-bold leading-snug"
                >
                  เข้าสู่ระบบผู้ดูแลระบบ
                </h2>
                <p className={`text-xs ${MUTED}`}>
                  Super Admin Control Plane
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="grid h-9 w-9 place-items-center rounded-full text-[#4A5751] hover:bg-[#F2F5F3] dark:text-slate-400 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {initialLinkState && (
              <div className="space-y-2 rounded-[10px] border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-700/50 dark:bg-amber-950/35">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>โหมดเชื่อมโยงบัญชีโซเชียล</span>
                </div>
                <p className="text-xs leading-relaxed text-amber-950/85 dark:text-amber-200/90">
                  ไม่พบบัญชี <strong>{initialLinkState.email}</strong> ({initialLinkState.provider})
                  กรุณากรอกชื่อผู้ใช้และรหัสผ่าน Super Admin เพื่อผูกบัญชี
                </p>
                {onClearLinkState && (
                  <button
                    type="button"
                    onClick={onClearLinkState}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-500/25 dark:text-amber-200"
                  >
                    ยกเลิกการผูกบัญชี
                  </button>
                )}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[10px] border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor={usernameId} className="text-sm font-semibold">
                  ชื่อผู้ใช้งาน (Username)
                </label>
                <input
                  id={usernameId}
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้ Super Admin"
                  required
                  className={FIELD}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={passwordId} className="text-sm font-semibold">
                    รหัสผ่าน
                  </label>
                  {capsLock && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Caps Lock เปิดอยู่
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id={passwordId}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) =>
                      setCapsLock(Boolean(e.getModifierState && e.getModifierState("CapsLock")))
                    }
                    onKeyUp={(e) =>
                      setCapsLock(Boolean(e.getModifierState && e.getModifierState("CapsLock")))
                    }
                    placeholder="กรอกรหัสผ่านของคุณ"
                    required
                    className={`${FIELD} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className={`absolute inset-y-0 right-0 flex w-12 items-center justify-center border-0 bg-transparent ${MUTED} hover:text-[#14201B] dark:hover:text-slate-100`}
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border-0 bg-[#14201B] dark:bg-slate-100 text-base font-bold text-white dark:text-slate-950 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white dark:border-slate-950/30 dark:border-t-slate-950" />
                    <span>กำลังเข้าสู่ระบบ...</span>
                  </>
                ) : (
                  <span>{initialLinkState ? "ผูกบัญชีและเข้าสู่ระบบ" : "เข้าสู่ระบบ"}</span>
                )}
              </button>
            </form>

            {!initialLinkState && (
              <div className="space-y-3">
                <div className={`flex items-center gap-3 text-[13px] ${MUTED}`}>
                  <span className="h-px flex-1 bg-[#DCE3DF] dark:bg-slate-800" />
                  หรือเข้าด้วยบัญชีที่ผูกไว้
                  <span className="h-px flex-1 bg-[#DCE3DF] dark:bg-slate-800" />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => triggerSocialLogin("google")}
                    className={socialBtn}
                  >
                    <svg className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Google</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => triggerSocialLogin("line")}
                    className={socialBtn}
                  >
                    <svg className="h-4 w-4 shrink-0 fill-[#06C755] transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.070 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
                    </svg>
                    <span>LINE</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => triggerSocialLogin("facebook")}
                    className={socialBtn}
                  >
                    <svg className="h-4 w-4 shrink-0 fill-[#1877F2] transition-transform group-hover:scale-105" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span>Facebook</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
