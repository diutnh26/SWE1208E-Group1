/* =========================================================
   calendar.js: trang Lịch (calendar.html), STT 31
   Hiển thị task theo hạn chót trên lưới tháng, làm nổi bật
   task quá hạn, lọc theo board, chuyển tháng trước và sau.

   1. Trạng thái trang (lưu trên URL: ?month=2027-01&board=b1)
   2. Board được xem: Member chỉ thấy board của mình
   3. Dựng lưới tháng
   4. Điều khiển: tháng trước, tháng sau, hôm nay, chọn board
   5. Khởi động trang
   ========================================================= */

import * as storage from "../core/storage.js";
import { el, loadPage } from "../core/ui.js";
import { doneColumnIds, isOverdue, toIso, todayIso } from "../core/utils.js";

/* ---------------------------------------------------------
   1. Trạng thái trang
   --------------------------------------------------------- */

// Ô ngày chỉ hiện tối đa 3 task, phần còn lại gom vào nút "+N task"
const VISIBLE_PER_DAY = 3;

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const $ = (selector) => document.querySelector(selector);

// Đọc tháng và board từ URL, để tải lại trang vẫn giữ nguyên chỗ đang xem
function readState() {
  const params = new URLSearchParams(location.search);
  const match = /^(\d{4})-(\d{2})$/.exec(params.get("month") ?? "");
  const now = new Date();
  return {
    year: match ? Number(match[1]) : now.getFullYear(),
    month: match ? Number(match[2]) - 1 : now.getMonth(), // 0 = tháng 1
    board: params.get("board") ?? "all",
  };
}

const state = readState();

// Ghi trạng thái lên URL bằng replaceState: không tạo thêm mục trong lịch sử
function writeState() {
  const params = new URLSearchParams();
  params.set(
    "month",
    `${state.year}-${String(state.month + 1).padStart(2, "0")}`,
  );
  if (state.board !== "all") params.set("board", state.board);
  history.replaceState(null, "", `${location.pathname}?${params}`);
}

/* ---------------------------------------------------------
   2. Board được xem
   Admin và người chưa đăng nhập (trước khi có auth.js) thấy mọi board;
   Member chỉ thấy board mình sở hữu
   --------------------------------------------------------- */

function visibleBoards() {
  const session = storage.getSession();
  const boards = storage.getAll("boards");
  return session?.role === "member"
    ? boards.filter((board) => board.ownerId === session.userId)
    : boards;
}

function renderBoardOptions(boards) {
  const select = $("#cal-board");
  if (!boards.some((board) => board.id === state.board)) state.board = "all";
  select.replaceChildren(
    el("option", { value: "all" }, "Board: tất cả"),
    ...boards.map((board) => el("option", { value: board.id }, board.title)),
  );
  select.value = state.board;
}

/* ---------------------------------------------------------
   3. Dựng lưới tháng
   Tuần bắt đầu từ Thứ Hai. Lưới gồm các tuần chứa ngày 1 đến ngày cuối
   tháng, nên có thể có ngày của tháng trước và tháng sau ở hai đầu.
   --------------------------------------------------------- */

const calendar = $(".calendar");
const headings = [...calendar.querySelectorAll(".calendar__head")];

function monthDays(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  // getDay(): Chủ Nhật = 0. Đổi sang Thứ Hai = 0 ... Chủ Nhật = 6
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
  const end = new Date(
    year,
    month,
    last.getDate() + (6 - ((last.getDay() + 6) % 7)),
  );

  const days = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    days.push(new Date(d));
  }
  return days;
}

// Task trong ngày: quá hạn trước, rồi độ ưu tiên cao trước, rồi theo tên
function sortTasks(tasks, done, today) {
  return tasks.sort(
    (a, b) =>
      isOverdue(b, done, today) - isOverdue(a, done, today) ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      a.title.localeCompare(b.title, "vi"),
  );
}

function eventLink(task, boardTitle, done, today) {
  const overdue = isOverdue(task, done, today);
  const finished = done.has(task.columnId);
  let className = "calendar__event";
  let suffix = "";
  if (overdue) {
    className += " calendar__event--overdue";
    suffix = " · quá hạn";
  } else if (finished) {
    className += " calendar__event--done";
    suffix = " · đã xong";
  }
  // board.js mở board theo ?id= và mở chi tiết task theo &task=
  const href = `board.html?id=${encodeURIComponent(task.boardId)}&task=${encodeURIComponent(task.id)}`;
  return el(
    "a",
    { className, href, title: `${task.title}${suffix} (${boardTitle})` },
    task.title + suffix,
  );
}

function dayCell(date, tasks, ctx) {
  const iso = toIso(date);
  const inMonth = date.getMonth() === state.month;
  const isToday = iso === ctx.today;

  let className = "calendar__day";
  if (!inMonth) className += " calendar__day--other";
  if (isToday) className += " calendar__day--today";

  // Ngày ngoài tháng ghi kèm tháng ("01/01") như bản tĩnh của Mốc 1
  const label = inMonth
    ? String(date.getDate())
    : `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
  const time = el(
    "time",
    {
      className: "calendar__date",
      datetime: iso,
      "aria-current": isToday ? "date" : null,
    },
    label,
  );

  const events = tasks.map((task) =>
    eventLink(task, ctx.boardTitles.get(task.boardId), ctx.done, ctx.today),
  );
  const hidden = events.slice(VISIBLE_PER_DAY);
  hidden.forEach((link) => (link.hidden = true));

  const more = hidden.length
    ? el(
        "button",
        {
          className: "calendar__more",
          type: "button",
          "aria-label": `Hiện thêm ${hidden.length} task ngày ${date.getDate()}/${date.getMonth() + 1}`,
          onClick: (event) => {
            hidden.forEach((link) => (link.hidden = false));
            event.currentTarget.remove();
            hidden[0].focus();
          },
        },
        `+${hidden.length} task`,
      )
    : null;

  return el("div", { className }, time, ...events, more);
}

function renderCalendar() {
  const boards = visibleBoards();
  renderBoardOptions(boards);
  writeState();

  const boardTitles = new Map(boards.map((board) => [board.id, board.title]));
  const done = doneColumnIds();
  const today = todayIso();

  // Gom task theo ngày hạn chót, chỉ lấy task thuộc board đang xem
  const byDate = new Map();
  for (const task of storage.getAll("tasks")) {
    if (!task.dueDate || !boardTitles.has(task.boardId)) continue;
    if (state.board !== "all" && task.boardId !== state.board) continue;
    if (!byDate.has(task.dueDate)) byDate.set(task.dueDate, []);
    byDate.get(task.dueDate).push(task);
  }

  const ctx = { boardTitles, done, today };
  const cells = monthDays(state.year, state.month).map((date) =>
    dayCell(date, sortTasks(byDate.get(toIso(date)) ?? [], done, today), ctx),
  );
  calendar.replaceChildren(...headings, ...cells);

  // Tiêu đề và thông báo cho trình đọc màn hình
  const monthLabel = `${state.month + 1}/${state.year}`;
  $("#cal-title").textContent = `Tháng ${monthLabel}`;
  $("#cal-heading").textContent =
    `Lịch tháng ${state.month + 1} năm ${state.year}`;
  document.title = `Lịch tháng ${monthLabel}`;

  const prefix = `${state.year}-${String(state.month + 1).padStart(2, "0")}`;
  const monthTasks = [...byDate.entries()]
    .filter(([date]) => date.startsWith(prefix))
    .flatMap(([, tasks]) => tasks);
  const overdue = monthTasks.filter((t) => isOverdue(t, done, today)).length;
  $("#cal-status").textContent = monthTasks.length
    ? `Tháng ${monthLabel} có ${monthTasks.length} task có hạn, ${overdue} task quá hạn.`
    : `Tháng ${monthLabel} không có task nào có hạn chót.`;
}

/* ---------------------------------------------------------
   4. Điều khiển
   --------------------------------------------------------- */

function shiftMonth(step) {
  const date = new Date(state.year, state.month + step, 1);
  state.year = date.getFullYear();
  state.month = date.getMonth();
  renderCalendar();
}

$("#cal-prev").addEventListener("click", () => shiftMonth(-1));
$("#cal-next").addEventListener("click", () => shiftMonth(1));
$("#cal-today").addEventListener("click", () => {
  const now = new Date();
  state.year = now.getFullYear();
  state.month = now.getMonth();
  renderCalendar();
});
$("#cal-board").addEventListener("change", (event) => {
  state.board = event.target.value;
  renderCalendar();
});

/* ---------------------------------------------------------
   5. Khởi động trang
   Vùng hiển thị trạng thái đang tải, lỗi: khung lịch.
   Giữ lại lưới để gắn lại sau khi dữ liệu sẵn sàng.
   --------------------------------------------------------- */

const wrap = $(".calendar-wrap");
const wrapContent = [...wrap.children];
loadPage(wrap, () => {
  wrap.replaceChildren(...wrapContent);
  renderCalendar();
});
