/* =========================================================
   boards.js: trang danh sách board (boards.html), STT 29; FR-08

   1. Đọc dữ liệu và tính số liệu của từng board
   2. Dựng card board
   3. Vẽ lại trang: tìm kiếm, sắp xếp, trạng thái rỗng
   4. Modal tạo, sửa board  (div#board-form)
   5. Xóa board và hoàn tác  (div#confirm-delete)
   6. Sự kiện và khởi động trang

   Member chỉ thấy board của mình. Admin thấy mọi board, kèm tên chủ board.
   ========================================================= */

import * as storage from "../core/storage.js";
import {
  closeModal,
  dotsIcon,
  el,
  focusByKey,
  loadPage,
  openModal,
  readName,
  showEmpty,
  toast,
  toastNextPage,
} from "../core/ui.js";
import {
  doneColumnIds,
  formatDate,
  normalize,
  shortName,
  visibleBoards,
} from "../core/utils.js";

const $ = (selector) => document.querySelector(selector);

const listArea = $("#board-list");
const searchInput = $("#board-search");
const sortSelect = $("#board-sort");
const boardForm = $("#board-form form");

// Ba cột có sẵn của board mới; cột cuối là cột hoàn thành
const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];

let editingId = null; // board đang sửa; null = đang tạo mới

const isAdmin = () => storage.getSession()?.role === "admin";

/* ---------------------------------------------------------
   1. Đọc dữ liệu
   --------------------------------------------------------- */

// Mỗi board kèm số cột, số task, phần trăm hoàn thành và chủ board
function boardSummaries() {
  const columns = storage.getAll("columns");
  const tasks = storage.getAll("tasks");
  const doneColumns = doneColumnIds();
  const owners = new Map(storage.getAll("users").map((u) => [u.id, u]));

  return visibleBoards().map((board) => {
    const ownTasks = tasks.filter((task) => task.boardId === board.id);
    const done = ownTasks.filter((t) => doneColumns.has(t.columnId)).length;
    return {
      ...board,
      columnCount: columns.filter((c) => c.boardId === board.id).length,
      taskCount: ownTasks.length,
      percent: ownTasks.length ? Math.round((done / ownTasks.length) * 100) : 0,
      owner: owners.get(board.ownerId),
    };
  });
}

const byTitle = (a, b) => a.title.localeCompare(b.title, "vi");

// Hai board bằng nhau ở tiêu chí chính thì xếp theo tên
const SORTS = {
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt) || byTitle(a, b),
  title: byTitle,
  tasks: (a, b) => b.taskCount - a.taskCount || byTitle(a, b),
};

/* ---------------------------------------------------------
   2. Dựng card board
   --------------------------------------------------------- */

function boardCard(board) {
  const bar = el("div", { className: "progress__bar" });
  bar.style.width = `${board.percent}%`;

  let className = "board-card";
  if (board.accent !== "default") className += ` board-card--${board.accent}`;

  const facts = [`${board.taskCount} task`, `${board.columnCount} cột`];
  if (isAdmin() && board.owner) facts.push(shortName(board.owner.name));

  return el(
    "li",
    { className, "data-board": board.id },
    el(
      "div",
      { className: "board-card__header" },
      el(
        "h2",
        { className: "board-card__title" },
        el(
          "a",
          {
            href: `board.html?id=${encodeURIComponent(board.id)}`,
            "data-focus-key": `board:${board.id}`,
          },
          board.title,
        ),
      ),
      el(
        "button",
        {
          className: "btn btn--icon btn--sm btn--ghost",
          type: "button",
          "aria-label": `Tùy chọn board ${board.title}`,
          "data-focus-key": `options:${board.id}`,
          onClick: () => openBoardForm(board.id),
        },
        dotsIcon(),
      ),
    ),
    el("p", { className: "text-muted" }, facts.join(" · ")),
    el("div", { className: "progress", "aria-hidden": "true" }, bar),
    el(
      "div",
      { className: "board-card__footer" },
      el(
        "span",
        {},
        board.taskCount ? `Hoàn thành ${board.percent}%` : "Chưa có task",
      ),
      el("span", {}, `Cập nhật ${formatDate(board.updatedAt).slice(0, 5)}`),
    ),
  );
}

/* ---------------------------------------------------------
   3. Vẽ lại trang
   --------------------------------------------------------- */

function render() {
  const all = boardSummaries();
  const keyword = normalize(searchInput.value);
  const boards = all
    .filter((board) => normalize(board.title).includes(keyword))
    .sort(SORTS[sortSelect.value]);

  const status = $("#board-status");
  status.hidden = !keyword;
  status.textContent = boards.length
    ? `Đang hiện ${boards.length} trên ${all.length} board.`
    : "Không có board nào khớp.";

  $(".toolbar").hidden = all.length === 0;

  if (all.length === 0) {
    showEmpty(listArea, {
      title: "Bạn chưa có board nào",
      text: "Tạo board đầu tiên để bắt đầu sắp xếp công việc.",
      actionLabel: "+ Tạo board đầu tiên",
      onAction: () => openBoardForm(),
    });
    return;
  }

  listArea.replaceChildren(
    el(
      "ul",
      { className: "board-grid", "aria-label": "Danh sách board" },
      ...boards.map(boardCard),
      el(
        "li",
        {},
        el(
          "button",
          {
            className: "board-card board-card--new",
            type: "button",
            "data-focus-key": "new-card",
            onClick: () => openBoardForm(),
          },
          "+ Board mới",
        ),
      ),
    ),
  );
}

/* ---------------------------------------------------------
   4. Modal tạo, sửa board
   --------------------------------------------------------- */

function openBoardForm(boardId = null) {
  const board = boardId ? storage.getById("boards", boardId) : null;
  editingId = board?.id ?? null;

  $("#board-form-title").textContent = board ? "Sửa board" : "Tạo board mới";
  $("#board-name").value = board?.title ?? "";
  boardForm.elements["board-accent"].value = board?.accent ?? "default";
  $("#board-hint").hidden = Boolean(board);
  $("#board-delete").hidden = !board;
  $("#board-save").textContent = board ? "Lưu board" : "Tạo board";

  openModal("#board-form");
  $("#board-name").select();
}

function reportError(error) {
  const known = error.name === "StorageError";
  if (!known) console.error(error);
  toast(known ? error.message : "Đã có lỗi khi lưu thay đổi.", {
    type: "danger",
  });
}

// Board mới thuộc về người đang đăng nhập và có sẵn ba cột
function createBoard(data) {
  const board = storage.insert("boards", {
    ownerId: storage.getSession().userId,
    ...data,
  });
  try {
    storage.insertMany(
      "columns",
      DEFAULT_COLUMNS.map((title, order) => ({
        boardId: board.id,
        title,
        order,
      })),
    );
  } catch (error) {
    storage.remove("boards", board.id); // không để lại board không có cột
    throw error;
  }
  return board;
}

boardForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = readName($("#board-name"));
  if (!title) return;
  const data = { title, accent: boardForm.elements["board-accent"].value };

  try {
    if (!editingId) {
      const board = createBoard(data);
      // Mở luôn board mới để thêm task
      closeModal(); // để nút Back không mở lại form
      toastNextPage(`Đã tạo board "${title}".`, { type: "success" });
      location.href = `board.html?id=${encodeURIComponent(board.id)}`;
      return;
    }
    storage.update("boards", editingId, data);
  } catch (error) {
    reportError(error);
    return; // giữ form để không mất nội dung đã nhập
  }
  render();
  closeModal();
  toast(`Đã lưu board "${title}".`, { type: "success" });
});

/* ---------------------------------------------------------
   5. Xóa board và hoàn tác
   --------------------------------------------------------- */

$("#board-delete").addEventListener("click", () => {
  const board = boardSummaries().find((item) => item.id === editingId);
  if (!board) return;
  $("#confirm-title").textContent = `Xóa board "${board.title}"?`;
  $("#confirm-desc").textContent = board.taskCount
    ? `${board.columnCount} cột và ${board.taskCount} task trong board cũng bị xóa.`
    : "Board chưa có task nào.";
  openModal("#confirm-delete");
  $("#confirm-ok").focus();
});

$("#confirm-ok").addEventListener("click", () => {
  const boardId = editingId;
  const data = storage.getBoardData(boardId);
  if (data) {
    try {
      storage.remove("boards", boardId);
    } catch (error) {
      reportError(error);
      return;
    }
  }
  render();
  closeModal();
  if (!data) return; // board đã bị xóa ở tab khác

  toast(`Đã xóa board "${data.boards[0].title}".`, {
    type: "success",
    action: { label: "Hoàn tác", onClick: () => restoreBoard(boardId, data) },
  });
});

function restoreBoard(boardId, data) {
  try {
    storage.setBoardData(boardId, data);
  } catch (error) {
    reportError(error);
    return;
  }
  render();
  focusByKey(`board:${boardId}`);
  toast(`Đã khôi phục board "${data.boards[0].title}".`, { type: "success" });
}

/* ---------------------------------------------------------
   6. Sự kiện và khởi động trang
   --------------------------------------------------------- */

$(".toolbar").addEventListener("submit", (event) => event.preventDefault());
searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);
$("#board-new").addEventListener("click", () => openBoardForm());

// Dữ liệu thay đổi ở một tab khác
window.addEventListener("storage", (event) => {
  if (event.key?.startsWith("nextup.") && event.key !== "nextup.theme") {
    render();
  }
});

loadPage(listArea, () => {
  closeModal(); // mở trang với #board-form trên URL: form chưa được chuẩn bị
  if (isAdmin()) $(".page-header__title").textContent = "Tất cả board";
  render();
});
