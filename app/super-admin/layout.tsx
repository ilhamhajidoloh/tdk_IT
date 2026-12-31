import type { ReactNode } from "react";
import RoleTheme from "../components/RoleTheme";

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RoleTheme role="super_admin" />
      {children}
    </>
  );
}
