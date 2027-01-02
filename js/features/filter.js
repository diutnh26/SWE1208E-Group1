/* =========================================================
   filter.js: tìm, lọc, sắp xếp và phân trang task, STT 27
   Các hàm chỉ nhận mảng task và trả về mảng mới, không thao tác DOM.
   board.js đọc các ô lọc trên trang rồi gọi filterAndSortTasks().

   Cách dùng:
     filterAndSortTasks(tasks, { search: "css", priority: "high" }, "due")
   ========================================================= */

// [SỬA 10] todayIso() tự viết được thay bằng hàm chung trong utils.js
import {
  doneColumnIds,
  isOverdue,
  normalize,
  todayIso,
  toIso,
} from "../core/utils.js";

// [SỬA 11] Ngày Chủ nhật của tuần chứa hôm nay (tuần bắt đầu từ thứ Hai,
// giống trang Lịch), dùng cho lựa chọn "Trong tuần này" trên board.html
function endOfWeek(today) {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  return toIso(date);
}

export function filterTasks(tasks, filters = {}) {
  const keyword = normalize(filters.search ?? "");
  // Tính một lần trước khi lọc, không tính lại cho từng task
  const today = filters.today ?? todayIso();
  const done = filters.due === "overdue" ? doneColumnIds() : null;
  const weekEnd = endOfWeek(today);

  return tasks.filter((task) => {
    const text = normalize(`${task.title ?? ""} ${task.description ?? ""}`);

    if (keyword && !text.includes(keyword)) {
      return false;
    }

    if (
      filters.boardId &&
      filters.boardId !== "all" &&
      task.boardId !== filters.boardId
    ) {
      return false;
    }

    if (
      filters.columnId &&
      filters.columnId !== "all" &&
      task.columnId !== filters.columnId
    ) {
      return false;
    }

    if (
      filters.priority &&
      filters.priority !== "all" &&
      task.priority !== filters.priority
    ) {
      return false;
    }

    if (
      filters.label &&
      filters.label !== "all" &&
      !(task.labelIds ?? []).includes(filters.label)
    ) {
      return false;
    }

    if (
      filters.assignee &&
      filters.assignee !== "all" &&
      !(task.assigneeIds ?? []).includes(filters.assignee)
    ) {
      return false;
    }

    if (filters.due && filters.due !== "all") {
      const dueDate = task.dueDate;

      if (filters.due === "none" && dueDate) {
        return false;
      }

      if (filters.due === "has-date" && !dueDate) {
        return false;
      }

      // [SỬA 12] Task đã xong thì không còn là quá hạn, dù hạn đã qua.
      // isOverdue() dùng chung với trang Lịch và Thống kê nên số liệu khớp.
      if (filters.due === "overdue" && !isOverdue(task, done, today)) {
        return false;
      }

      // [SỬA 11] Từ hôm nay đến hết Chủ nhật
      if (
        filters.due === "week" &&
        !(dueDate && dueDate >= today && dueDate <= weekEnd)
      ) {
        return false;
      }

      if (filters.due === "today" && dueDate !== today) {
        return false;
      }

      if (filters.due === "upcoming" && !(dueDate && dueDate >= today)) {
        return false;
      }
    }

    return true;
  });
}

const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortTasks(tasks, sort = "newest") {
  const result = [...tasks];

  const byTitle = (a, b) => (a.title ?? "").localeCompare(b.title ?? "", "vi");

  const byDue = (a, b) =>
    (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");

  const byCreated = (a, b) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

  const comparators = {
    newest: byCreated,

    oldest: (a, b) => byCreated(b, a),

    title: byTitle,

    due: byDue,

    priority: (a, b) =>
      (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) ||
      byDue(a, b),
  };

  return result.sort(comparators[sort] ?? comparators.newest);
}

// [SỬA 13] Bỏ các dòng import từ filterTasks.js, sortTasks.js,
// filterAndSortTasks.js và paginate.js: những file đó không tồn tại, và các
// hàm đã nằm ngay trong file này nên gọi thẳng được.
export function filterAndSortTasks(tasks, filters = {}, sort = "newest") {
  return sortTasks(filterTasks(tasks, filters), sort);
}

export function paginate(items, page = 1, pageSize = 10) {
  const size = Math.max(1, Number(pageSize) || 10);

  const totalPages = Math.max(1, Math.ceil(items.length / size));

  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const start = (currentPage - 1) * size;

  return {
    items: items.slice(start, start + size),

    page: currentPage,

    pageSize: size,

    totalItems: items.length,

    totalPages: totalPages,
  };
}

// [SỬA 14] Bỏ đoạn chạy thử ở cuối file (filterTasks(tasks, ...), console.log):
// biến tasks không có ở đây nên file dừng vì ReferenceError ngay khi được nạp.
