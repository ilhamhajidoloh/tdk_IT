import type { ReactNode } from "react";
import RoleTheme from "../components/RoleTheme";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RoleTheme role="admin" />
      {children}
    </>
  );
}
