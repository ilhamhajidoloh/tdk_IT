"use client";

import { useEffect, type ReactNode } from "react";
import "./admin-theme.css";

/**
 * ติดธีม "สมุดทะเบียน" ให้ทุกหน้าใต้ /admin
 * ตั้งที่ <html> เพื่อให้ Drawer / Modal / SweetAlert ที่ portal ไป <body> ได้ธีมเดียวกัน
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute("data-role");
    root.setAttribute("data-role", "admin");
    return () => {
      if (previous) root.setAttribute("data-role", previous);
      else root.removeAttribute("data-role");
    };
  }, []);

  return <>{children}</>;
}
