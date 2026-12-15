"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  /**
   * If the handler returns a Promise, the button shows a spinner and ignores
   * further clicks until it settles (no double submit, no extra state needed).
   */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void | null | Promise<unknown>;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent)] text-[var(--accent-foreground)] border border-transparent hover:opacity-90",
  secondary:
    "bg-[var(--surface-card)] text-[var(--ink)] border border-[var(--border-hairline)] hover:bg-[var(--surface-2)] hover:border-[var(--border-strong)]",
  ghost:
    "bg-transparent text-[var(--ink-muted)] border border-transparent hover:bg-[var(--surface-2)] hover:text-[var(--ink)]",
  danger:
    "bg-[var(--status-danger)] text-white border border-transparent hover:opacity-90",
};

/**
 * Standard Admin button primitive. Enforces >=44px touch target and flat accent tokens (no gradients).
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    loading = false,
    icon,
    fullWidth = false,
    disabled,
    className = "",
    type = "button",
    children,
    onClick,
    ...rest
  },
  ref
) {
  const [pending, setPending] = useState(false);
  const lockRef = useRef(false); // blocks a second click before state re-renders
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (lockRef.current) return;
      const result = onClick?.(e);
      if (result && typeof (result as Promise<unknown>).then === "function") {
        lockRef.current = true;
        setPending(true);
        const done = () => {
          lockRef.current = false;
          if (mountedRef.current) setPending(false);
        };
        (result as Promise<unknown>).then(done, done);
      }
    },
    [onClick]
  );

  const busy = loading || pending;
  const isDisabled = disabled || busy;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={busy || undefined}
      onClick={handleClick}
      className={[
        "inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        VARIANT_CLASSES[variant],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {busy ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : icon ? (
        <span className="shrink-0 flex items-center" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
});

export default Button;
