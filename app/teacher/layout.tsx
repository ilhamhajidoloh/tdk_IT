"use client";

import { useEffect, type ReactNode } from "react";
import RoleTheme from "../components/RoleTheme";

/**
 * Marks the teacher portal for the touch sizing rules in globals.css.
 * Set on <html> so dialogs portalled to <body> get the same sizes.
 */
export default function TeacherLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-touch-ui", "");
    return () => root.removeAttribute("data-touch-ui");
  }, []);

  return (
    <>
      <RoleTheme role="teacher" />
      {children}
    </>
  );
}
