"use client";

import { useEffect } from "react";

/**
 * ตั้ง data-role บน <html> ให้สีเส้นใต้แถบหัวตรงกับส่วนที่เปิดอยู่ (ดู app/theme.css)
 * ตั้งที่ <html> เพื่อให้ Drawer / Modal / SweetAlert ที่ portal ไป <body> ได้ค่าเดียวกัน
 */
export default function RoleTheme({ role }: { role: "admin" | "teacher" | "student" | "super_admin" }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute("data-role");
    root.setAttribute("data-role", role);
    return () => {
      if (previous) root.setAttribute("data-role", previous);
      else root.removeAttribute("data-role");
    };
  }, [role]);

  return null;
}
