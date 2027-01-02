/* =========================================================
   theme.js: nhớ lựa chọn giao diện sáng/tối giữa các trang (FR-30)
   Nạp trên cả 8 trang:
     <script type="module" src="js/core/theme.js"></script>

   Việc đổi màu vẫn do CSS làm (tokens.css):
     :root:has(#toggleBtn:checked) { color-scheme: dark; }
   File này chỉ làm hai việc:
   1. Khi trang tải: đánh dấu lại checkbox #toggleBtn theo lựa chọn đã lưu
   2. Khi người dùng bấm nút: lưu lựa chọn mới vào localStorage (nextup.theme)
   Nếu JavaScript bị tắt, nút vẫn đổi được giao diện, chỉ không được nhớ.
   ========================================================= */

import { getTheme, setTheme } from "./storage.js";

const toggle = document.getElementById("toggleBtn");

if (toggle) {
  restoreTheme();

  // Lưu lựa chọn mỗi lần người dùng bấm nút
  toggle.addEventListener("change", () => {
    setTheme(toggle.checked ? "dark" : "light");
  });

  // Đồng bộ khi người dùng đổi giao diện ở một tab khác của cùng trang web
  window.addEventListener("storage", (event) => {
    if (event.key === "nextup.theme") restoreTheme();
  });
}

// Đặt lại trạng thái checkbox mà không chạy hiệu ứng chuyển màu,
// để trang không "nháy" từ sáng sang tối ngay lúc mở
function restoreTheme() {
  const isDark = getTheme() === "dark";
  if (toggle.checked === isDark) return;

  const root = document.documentElement;
  root.classList.add("theme-restoring");
  toggle.checked = isDark;
  // Hai khung hình: trình duyệt vẽ xong màu mới rồi mới bật lại transition
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("theme-restoring")),
  );
}
