import Swal from "sweetalert2";

/** Opens a blank window for a printable document, telling the user if it is blocked. */
export function openPrintWindow(): Window | null {
  const win = window.open("", "_blank");
  if (!win) {
    Swal.fire({
      icon: "warning",
      title: "เบราว์เซอร์บล็อกหน้าต่างเอกสาร",
      text: "อนุญาตป๊อปอัปสำหรับเว็บไซต์นี้ แล้วกดพิมพ์อีกครั้ง",
      confirmButtonText: "ตกลง",
    });
  }
  return win;
}
