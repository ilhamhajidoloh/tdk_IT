import { isEvaluationTermOpen } from "./evaluation";
import { checkTeachingRecords } from "./teachingAccess";

/**
 * Who may be written to, and when. The term must match the subject for
 * everyone; admins are not held to the evaluation window.
 */
export async function checkEvaluationWrite(write: {
  subjectId: string | number;
  studentId: string;
  term: string;
  schoolId: string;
  isAdmin: boolean;
}): Promise<string | null> {
  const access = await checkTeachingRecords({
    subjectId: write.subjectId,
    studentIds: [write.studentId],
    schoolId: write.schoolId,
  });
  if (!access.ok) return access.error;
  if (write.term !== access.term) return "ภาคเรียนไม่ตรงกับรายวิชา";
  if (write.isAdmin) return null;
  if (!isEvaluationTermOpen(access.term.split("/")[0])) return "การประเมินเปิดเฉพาะภาคเรียนที่ 2";
  if (!access.isOpen) return "อยู่นอกช่วงเวลาเปิดรับการประเมิน";
  return null;
}
