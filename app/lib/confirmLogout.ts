import Swal from "sweetalert2";

/** ถามยืนยันก่อนออกจากระบบ ใช้ร่วมกันทุก role */
export async function confirmLogout() {
  const result = await Swal.fire({
    title: "ออกจากระบบ?",
    text: "คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ?",
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "ออกจากระบบ",
    cancelButtonText: "ยกเลิก",
    confirmButtonColor: "var(--destructive)",
  });
  return result.isConfirmed;
}
