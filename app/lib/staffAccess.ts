import type { SchoolContext } from "./schoolContext";

/** Teachers, admins and co-admins: the callers who may read other students' scores. */
export function isStaff(context: SchoolContext | null): context is SchoolContext {
  return !!context && (context.canAccessAdmin || context.role === "teacher");
}
