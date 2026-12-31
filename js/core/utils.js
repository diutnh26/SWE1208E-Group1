/* =========================================================
   utils.js: hàm tiện ích dùng chung cho các feature module
   (admin.js, calendar.js, stats.js, board.js...)

   1. Ngày tháng
   2. Chữ: bỏ dấu, tên ngắn, chữ viết tắt
   3. Trạng thái task: hoàn thành, quá hạn
   4. Quyền xem: board người dùng được thấy

   Các hàm ở mục 1 và 2 không đọc dữ liệu; mục 3 và 4 đọc qua storage.js.
   ========================================================= */

import { getAll, getSession } from "./storage.js";

/* ---------------------------------------------------------
   1. Ngày tháng
   Dữ liệu lưu ngày dạng ISO "YYYY-MM-DD" (báo cáo mục 3.2.2).
   So sánh hai chuỗi ISO cũng chính là so sánh hai ngày.
   --------------------------------------------------------- */

const pad = (n) => String(n).padStart(2, "0");

// Date -> "YYYY-MM-DD" theo giờ máy (không dùng toISOString vì đó là giờ UTC,
// ở Việt Nam trước 7 giờ sáng sẽ ra ngày hôm trước)
export function toIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso() {
  return toIso(new Date());
}

// "2026-11-20" -> "20/11/2026"
export function formatDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/* ---------------------------------------------------------
   2. Chữ
   --------------------------------------------------------- */

// Bỏ dấu tiếng Việt và chữ hoa, để tìm "dieu tinh" vẫn ra "Diệu Tình"
export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

// Hai chữ cái đầu của hai từ cuối: "Hoàng Minh Hiếu" -> "MH"
export function initials(name) {
  const words = name.trim().split(/\s+/).slice(-2);
  return words
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

// Tên ngắn gồm hai từ cuối: "Nguyễn Thị Diệu Tình" -> "Diệu Tình"
export function shortName(name) {
  return name.trim().split(/\s+/).slice(-2).join(" ");
}

/* ---------------------------------------------------------
   3. Trạng thái task
   --------------------------------------------------------- */

/**
 * Mã các cột "hoàn thành": cột cuối (order lớn nhất) của mỗi board,
 * thường là "Done". Một task nằm trong các cột này là task đã xong.
 */
export function doneColumnIds() {
  const lastByBoard = new Map();
  for (const column of getAll("columns")) {
    const current = lastByBoard.get(column.boardId);
    if (!current || column.order > current.order) {
      lastByBoard.set(column.boardId, column);
    }
  }
  return new Set([...lastByBoard.values()].map((column) => column.id));
}

// Quá hạn: có hạn chót, hạn đã qua (trước hôm nay) và chưa hoàn thành
export function isOverdue(task, doneColumns, today = todayIso()) {
  return Boolean(
    task.dueDate && task.dueDate < today && !doneColumns.has(task.columnId),
  );
}

/* ---------------------------------------------------------
   4. Quyền xem
   --------------------------------------------------------- */

// Admin và người chưa đăng nhập (trước khi có auth.js) thấy mọi board;
// Member chỉ thấy board mình sở hữu
export function visibleBoards() {
  const session = getSession();
  const boards = getAll("boards");
  return session?.role === "member"
    ? boards.filter((board) => board.ownerId === session.userId)
    : boards;
}
