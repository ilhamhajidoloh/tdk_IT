import type { Viewport } from "next";
import type { ReactNode } from "react";
import TouchUi from "./TouchUi";
import RoleTheme from "../components/RoleTheme";

// Lets env(safe-area-inset-*) report the notch and home indicator on phones.
export const viewport: Viewport = { viewportFit: "cover" };

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TouchUi />
      <RoleTheme role="student" />
      {children}
    </>
  );
}
