/* =========================================================
   board.js: trang Kanban (board.html), STT 22, 25, 26, 34, 35
   Hiển thị board từ dữ liệu, quản lý cột và task, kéo thả,
   chi tiết task với checklist, tìm kiếm và lọc (dùng filter.js).

   1. Trạng thái trang và board đang mở (?id=b1&task=t5)
   2. Đọc dữ liệu: cột, task, bộ lọc
   3. Dựng card và cột
   4. Vẽ lại trang
   5. Thay đổi dữ liệu: chạy một thao tác, hoàn tác, di chuyển task
   6. Kéo thả bằng HTML5 Drag and Drop API
   7. Modal tạo, sửa task  (div#task-form)
   8. Modal chi tiết task, checklist  (div#task-detail)
   9. Modal đổi tên board, thêm và sửa cột, xác nhận xóa
   10. Sự kiện và khởi động trang

   Cách làm chung: mọi thao tác ghi dữ liệu qua storage.js rồi gọi render()
   vẽ lại cả board. Trang luôn đúng với dữ liệu, không phải sửa từng phần tử.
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
} from "../core/ui.js";
import {
  doneColumnIds,
  formatDate,
  initials,
  isOverdue,
  shortName,
  todayIso,
  visibleBoards,
} from "../core/utils.js";
import { filterTasks, sortTasks } from "./filter.js";
import { bindShortcuts, createHistory } from "./history.js";

/* ---------------------------------------------------------
   1. Trạng thái trang và board đang mở
   --------------------------------------------------------- */

const $ = (selector) => document.querySelector(selector);

const PRIORITY_LABEL = {
  high: "Ưu tiên cao",
  medium: "Trung bình",
  low: "Thấp",
};

const state = {
  boardId: null,
  detailId: null, // task đang mở trong modal chi tiết
  editingId: null, // task đang sửa; null = đang tạo mới
  columnId: null, // cột đang sửa; null = đang thêm cột
  onConfirm: null, // việc cần làm khi bấm Xóa trong modal xác nhận
  draggingId: null, // task đang được kéo
};

const boardArea = $("#board");

// Board mở theo ?id=; không có id thì mở board đầu tiên được xem.
// Trả về null khi id không tồn tại hoặc là board của người khác
function findBoard() {
  const boards = visibleBoards();
  const id = new URLSearchParams(location.search).get("id");
  return (id ? boards.find((board) => board.id === id) : boards[0]) ?? null;
}

const currentBoard = () => storage.getById("boards", state.boardId);

/* ---------------------------------------------------------
   2. Đọc dữ liệu
   --------------------------------------------------------- */

const byOrder = (a, b) => a.order - b.order;

const boardColumns = () =>
  storage.query("columns", (c) => c.boardId === state.boardId).sort(byOrder);

const boardTasks = () =>
  storage.query("tasks", (t) => t.boardId === state.boardId).sort(byOrder);

const columnTasks = (columnId) =>
  boardTasks().filter((task) => task.columnId === columnId);

const taskSubtasks = (taskId) =>
  storage.query("subtasks", (s) => s.taskId === taskId).sort(byOrder);

const filterForm = $(".filters");
const sortSelect = $("#task-sort");

function readFilters() {
  return {
    search: $("#task-search").value,
    label: $("#filter-label").value,
    priority: $("#filter-priority").value,
    due: $("#filter-due").value,
    assignee: $("#filter-assignee").value,
  };
}

const isFiltering = ({ search, ...selects }) =>
  search.trim() !== "" ||
  Object.values(selects).some((value) => value !== "all");

// Người có thể được giao task: Member đang hoạt động
const members = () =>
  storage.query(
    "users",
    (user) => user.role === "member" && user.status === "active",
  );

/* ---------------------------------------------------------
   3. Dựng card và cột
   --------------------------------------------------------- */

const labelChip = (label) =>
  el("span", { className: `chip chip--${label.color}` }, label.name);

function avatarGroup(users) {
  return el(
    "span",
    { className: "avatar-group" },
    ...users.map((user) =>
      el(
        "span",
        {
          className: "avatar",
          role: "img",
          title: shortName(user.name),
          "aria-label": `Giao cho ${shortName(user.name)}`,
        },
        initials(user.name),
      ),
    ),
  );
}

function dueText(task, overdue) {
  if (!task.dueDate) return "Chưa có hạn";
  const day = formatDate(task.dueDate).slice(0, 5); // "28/12/2026" -> "28/12"
  return overdue ? `Quá hạn ${day}` : `Hạn ${day}`;
}

// Nút chuyển cột: cách thay thế kéo thả cho bàn phím và màn hình cảm ứng
function moveButton(task, column, direction) {
  if (!column) return null;
  return el(
    "button",
    {
      className: "btn btn--sm",
      type: "button",
      "aria-label": `Chuyển ${task.title} sang ${column.title}`,
      "data-focus-key": `move:${task.id}:${direction}`,
      onClick: () => moveToColumn(task.id, column),
    },
    direction === "prev" ? "← Chuyển" : "Chuyển →",
  );
}

function taskCard(task, ctx, columnIndex) {
  const isDone = ctx.done.has(task.columnId);
  const overdue = isOverdue(task, ctx.done, ctx.today);
  const labels = task.labelIds.map((id) => ctx.labels.get(id)).filter(Boolean);
  const users = task.assigneeIds.map((id) => ctx.users.get(id)).filter(Boolean);
  const subtasks = ctx.subtasks.get(task.id) ?? [];
  const doneCount = subtasks.filter((s) => s.done).length;

  let className = "task-card";
  if (task.color !== "default") className += ` task-card--${task.color}`;
  if (isDone) className += " task-card--done";

  let progress = null;
  if (subtasks.length > 0) {
    const bar = el("div", { className: "progress__bar" });
    bar.style.width = `${(doneCount / subtasks.length) * 100}%`;
    progress = el(
      "div",
      {
        className: "progress",
        role: "img",
        "aria-label": `Hoàn thành ${doneCount} trên ${subtasks.length} việc nhỏ`,
      },
      bar,
    );
  }

  return el(
    "li",
    {
      className,
      draggable: "true",
      "data-task": task.id,
      onDragstart: (event) => startDrag(event, task.id),
      onDragend: endDrag,
    },
    el(
      "div",
      { className: "chip-list" },
      ...labels.map(labelChip),
      el(
        "span",
        { className: `priority priority--${task.priority}` },
        PRIORITY_LABEL[task.priority],
      ),
    ),
    el(
      "h3",
      { className: "task-card__title" },
      el(
        "a",
        {
          href: "#task-detail",
          // Link vốn tự kéo được; tắt đi để kéo cả card
          draggable: "false",
          "data-focus-key": `task:${task.id}`,
          onClick: (event) => {
            event.preventDefault();
            openDetail(task.id);
          },
        },
        task.title,
      ),
    ),
    progress,
    el(
      "div",
      { className: "task-card__meta" },
      el(
        "span",
        { className: overdue ? "due due--overdue" : "due" },
        dueText(task, overdue),
      ),
      subtasks.length > 0
        ? el(
            "span",
            { className: "task-card__checklist" },
            `${doneCount}/${subtasks.length} việc`,
          )
        : null,
      users.length > 0 ? avatarGroup(users) : null,
    ),
    el(
      "div",
      { className: "task-card__move" },
      moveButton(task, ctx.columns[columnIndex - 1], "prev"),
      moveButton(task, ctx.columns[columnIndex + 1], "next"),
    ),
  );
}

// Màu cột theo vị trí: cột đầu, các cột giữa, cột cuối (hoàn thành)
function columnClass(index, total) {
  if (index === total - 1) return "board-column board-column--done";
  if (index === 0) return "board-column board-column--todo";
  return "board-column board-column--progress";
}

function emptyMessage(ctx, columnIndex) {
  const item = el("li", { className: "board-column__empty" });
  if (ctx.total === 0 && columnIndex === 0) {
    showEmpty(item, {
      title: "Board chưa có task",
      text: "Tạo task đầu tiên để bắt đầu.",
      actionLabel: "+ Tạo task",
      onAction: () => openTaskForm(null, ctx.columns[0].id),
    });
  } else {
    item.textContent = ctx.filtering ? "Không có task khớp" : "Chưa có task";
  }
  return item;
}

function columnSection(column, index, ctx) {
  const visible = ctx.visible.filter((task) => task.columnId === column.id);
  const total = ctx.tasks.filter((task) => task.columnId === column.id).length;
  const titleId = `col-${column.id}-title`;

  const list = el(
    "ul",
    { className: "board-column__list", "data-list": column.id },
    ...(visible.length > 0
      ? visible.map((task) => taskCard(task, ctx, index))
      : [emptyMessage(ctx, index)]),
  );

  return el(
    "section",
    {
      className: columnClass(index, ctx.columns.length),
      id: `col-${column.id}`,
      "aria-labelledby": titleId,
      onDragover: (event) => dragOver(event, column.id, list),
      onDrop: (event) => dropTask(event, column.id),
    },
    el(
      "div",
      { className: "board-column__header" },
      el("h2", { className: "board-column__title", id: titleId }, column.title),
      el(
        "span",
        {
          className: "board-column__count",
          title: ctx.filtering ? "Số task khớp / tổng số" : "Số task",
        },
        ctx.filtering ? `${visible.length}/${total}` : String(total),
      ),
      el(
        "button",
        {
          className: "btn btn--icon btn--sm btn--ghost",
          type: "button",
          "aria-label": `Tùy chọn cột ${column.title}`,
          "data-focus-key": `column:${column.id}`,
          onClick: () => openColumnForm(column.id),
        },
        dotsIcon(),
      ),
    ),
    list,
    el(
      "button",
      {
        className: "btn btn--dashed",
        type: "button",
        "aria-label": `Thêm task vào cột ${column.title}`,
        "data-focus-key": `add:${column.id}`,
        onClick: () => openTaskForm(null, column.id),
      },
      "+ Thêm task",
    ),
  );
}

/* ---------------------------------------------------------
   4. Vẽ lại trang
   --------------------------------------------------------- */

// Gom dữ liệu một lần cho cả lượt vẽ, để mỗi card không phải đọc lại
function buildContext() {
  const filters = readFilters();
  const tasks = boardTasks();
  const shown = filterTasks(tasks, filters);

  const subtasks = new Map();
  for (const subtask of storage.getAll("subtasks")) {
    if (!subtasks.has(subtask.taskId)) subtasks.set(subtask.taskId, []);
    subtasks.get(subtask.taskId).push(subtask);
  }
  const toMap = (records) => new Map(records.map((r) => [r.id, r]));

  return {
    columns: boardColumns(),
    tasks,
    total: tasks.length,
    filtering: isFiltering(filters),
    visible:
      sortSelect.value === "manual"
        ? shown
        : sortTasks(shown, sortSelect.value),
    labels: toMap(storage.getAll("labels")),
    users: toMap(storage.getAll("users")),
    subtasks,
    done: doneColumnIds(),
    today: todayIso(),
  };
}

// Điền lại một ô lọc nhưng giữ lựa chọn hiện tại nếu còn tồn tại
function fillSelect(select, firstLabel, records, toText) {
  const current = select.value;
  select.replaceChildren(
    el("option", { value: "all" }, firstLabel),
    ...records.map((r) => el("option", { value: r.id }, toText(r))),
  );
  select.value = records.some((r) => r.id === current) ? current : "all";
}

function render() {
  const board = currentBoard();
  if (!board) {
    renderNotFound();
    return;
  }

  fillSelect(
    $("#filter-label"),
    "Nhãn: tất cả",
    storage.getAll("labels"),
    (label) => label.name,
  );
  fillSelect(
    $("#filter-assignee"),
    "Người được giao: tất cả",
    members(),
    (user) => shortName(user.name),
  );

  const ctx = buildContext();
  $("#board-title").textContent = board.title;
  document.title = board.title;

  $(".column-tabs").replaceChildren(
    ...ctx.columns.map((column) =>
      el(
        "a",
        { className: "column-tabs__link", href: `#col-${column.id}` },
        `${column.title} · ${ctx.visible.filter((t) => t.columnId === column.id).length}`,
      ),
    ),
  );

  const status = $("#board-status");
  status.hidden = !ctx.filtering;
  status.textContent = ctx.visible.length
    ? `Đang hiện ${ctx.visible.length} trên ${ctx.total} task.`
    : "Không có task nào khớp bộ lọc.";

  // Vẽ lại sẽ thay mọi phần tử, nên nhớ vị trí cuộn và focus để trả về
  const scrollLeft = boardArea.scrollLeft;
  const scrolls = new Map(
    [...boardArea.querySelectorAll("[data-list]")].map((list) => [
      list.dataset.list,
      list.scrollTop,
    ]),
  );
  const focusKey = boardArea.contains(document.activeElement)
    ? document.activeElement.dataset.focusKey
    : null;

  boardArea.replaceChildren(
    ...ctx.columns.map((column, index) => columnSection(column, index, ctx)),
    el(
      "button",
      {
        className: "board-column board-column--add",
        type: "button",
        "data-focus-key": "add-column",
        onClick: () => openColumnForm(null),
      },
      "+ Thêm cột",
    ),
  );

  boardArea.scrollLeft = scrollLeft;
  boardArea.querySelectorAll("[data-list]").forEach((list) => {
    list.scrollTop = scrolls.get(list.dataset.list) ?? 0;
  });
  focusByKey(focusKey);
}

function renderNotFound() {
  // Phân biệt người dùng mới chưa có board với link sai hoặc board đã xóa
  const isNew = visibleBoards().length === 0;
  const title = isNew ? "Bạn chưa có board" : "Không tìm thấy board";
  $("#board-title").textContent = title;
  document.title = title;
  // Các công cụ của board không có gì để thao tác
  [".board-bar__actions", ".filters", ".column-tabs", "#board-rename"].forEach(
    (selector) => ($(selector).hidden = true),
  );
  $("#board-status").hidden = true;
  showEmpty(boardArea, {
    title,
    text: isNew
      ? "Tạo board đầu tiên ở trang danh sách board."
      : "Board đã bị xóa hoặc bạn không có quyền xem.",
    actionLabel: "Về danh sách board",
    actionHref: "boards.html",
  });
}

/* ---------------------------------------------------------
   5. Thay đổi dữ liệu
   --------------------------------------------------------- */

let undoToast = null; // thông báo "Đã xóa..." đang có nút Hoàn tác

// Hai nút trên thanh board: tên thao tác hiện khi rê chuột
function updateHistoryButtons({ undo, redo }) {
  const undoButton = $("#board-undo");
  const redoButton = $("#board-redo");
  undoButton.disabled = !undo;
  redoButton.disabled = !redo;
  undoButton.title = undo ? `Hoàn tác: ${undo} (Ctrl+Z)` : "Hoàn tác (Ctrl+Z)";
  redoButton.title = redo ? `Làm lại: ${redo} (Ctrl+Y)` : "Làm lại (Ctrl+Y)";
  // Nút trong thông báo chỉ đúng với thao tác vừa xong
  undoToast?.remove();
}

const actions = createHistory({ onChange: updateHistoryButtons });

function reportError(error) {
  const known = error.name === "StorageError";
  if (!known) console.error(error);
  toast(known ? error.message : "Đã có lỗi khi lưu thay đổi.", {
    type: "danger",
  });
}

// Chạy một thao tác ghi dữ liệu, ghi vào lịch sử rồi vẽ lại.
// label là tên thao tác, ví dụ: xóa task "Viết báo cáo".
// Trả về true nếu thành công; lỗi giữa chừng thì trả dữ liệu về như trước
function change(label, action) {
  const before = storage.getBoardData(state.boardId);
  if (!before) {
    render(); // board vừa bị xóa ở tab khác
    return false;
  }
  let ok = true;
  try {
    action();
    actions.record(label, before, storage.getBoardData(state.boardId));
  } catch (error) {
    ok = false;
    try {
      storage.setBoardData(state.boardId, before);
    } catch {
      // Bộ nhớ vẫn đầy: giữ dữ liệu đang có, lỗi gốc được báo bên dưới
    }
    reportError(error);
  }
  render();
  return ok;
}

// direction: "undo" hoặc "redo"
function travel(direction) {
  const hadFocus = document.activeElement !== document.body;
  let label = null;
  try {
    label = actions[direction]((data) =>
      storage.setBoardData(state.boardId, data),
    );
  } catch (error) {
    reportError(error);
    return;
  }
  const text = direction === "undo" ? "hoàn tác" : "làm lại";
  if (!label) {
    toast(`Không còn thao tác nào để ${text}.`);
    return;
  }
  render();
  toast(`Đã ${text}: ${label}.`, { type: "success" });
  // Nút vừa bấm có thể đã tắt, hoặc card đang focus không còn: đưa focus
  // sang nút còn dùng được để người dùng bàn phím không bị về đầu trang
  const focused = document.activeElement;
  if (hadFocus && (focused === document.body || focused.disabled)) {
    $("#board-undo:enabled, #board-redo:enabled")?.focus();
  }
}

// Thông báo sau khi xóa, kèm nút Hoàn tác
function toastDeleted(message) {
  undoToast = toast(message, {
    type: "success",
    action: { label: "Hoàn tác", onClick: () => travel("undo") },
  });
}

// Ghi lại order 0, 1, 2... theo thứ tự trong mảng, chỉ lưu bản ghi bị đổi
function saveOrder(entity, records) {
  records.forEach((record, order) => {
    if (record.order !== order) storage.update(entity, record.id, { order });
  });
}

// Đặt task vào cột, ngay trước task beforeId; không có beforeId thì xuống cuối
function placeTask(taskId, columnId, beforeId = null) {
  const task = storage.getById("tasks", taskId);
  const siblings = columnTasks(columnId).filter((t) => t.id !== taskId);
  const found = siblings.findIndex((t) => t.id === beforeId);
  siblings.splice(found === -1 ? siblings.length : found, 0, task);

  if (task.columnId !== columnId) storage.update("tasks", taskId, { columnId });
  saveOrder("tasks", siblings);
}

function moveToColumn(taskId, column) {
  const task = storage.getById("tasks", taskId);
  const moved = change(`chuyển "${task.title}" sang ${column.title}`, () =>
    placeTask(taskId, column.id),
  );
  if (!moved) return;
  toast(`Đã chuyển "${task.title}" sang ${column.title}.`, { type: "success" });
  // Nút vừa bấm có thể không còn (card đã ở cột ngoài cùng)
  if (document.activeElement === document.body) focusByKey(`task:${taskId}`);
}

/* ---------------------------------------------------------
   6. Kéo thả
   dragstart: nhớ task đang kéo. dragover: hiện ô "Thả vào đây" ở vị trí
   sẽ thả. drop: lưu cột và thứ tự mới. dragend: dọn dẹp, kể cả khi hủy.
   --------------------------------------------------------- */

const dropZone = el(
  "li",
  { className: "drop-zone", "aria-hidden": "true" },
  "Thả vào đây",
);

function startDrag(event, taskId) {
  state.draggingId = taskId;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", taskId); // Firefox cần dòng này
  // Chờ trình duyệt chụp xong hình card rồi mới đổi kiểu card gốc
  const card = event.currentTarget;
  setTimeout(() => card.classList.add("task-card--dragging"));
}

function endDrag(event) {
  state.draggingId = null;
  dropZone.remove();
  event.currentTarget.classList.remove("task-card--dragging");
}

// Card đầu tiên có tâm nằm dưới con trỏ: task sẽ được chèn trước card này
function cardBelow(list, y) {
  return (
    [...list.querySelectorAll(".task-card:not(.task-card--dragging)")].find(
      (card) => {
        const box = card.getBoundingClientRect();
        return y < box.top + box.height / 2;
      },
    ) ?? null
  );
}

function dragOver(event, columnId, list) {
  if (!state.draggingId) return; // đang kéo thứ khác, ví dụ một tệp
  const sameColumn =
    storage.getById("tasks", state.draggingId)?.columnId === columnId;
  const manual = sortSelect.value === "manual";
  // Đang sắp xếp theo hạn hay ưu tiên thì thứ tự do phép sắp xếp quyết định,
  // kéo trong cùng một cột không có ý nghĩa
  if (sameColumn && !manual) return;

  event.preventDefault(); // cho phép thả vào cột này
  event.dataTransfer.dropEffect = "move";
  const next = manual ? cardBelow(list, event.clientY) : null;
  // Chỉ chèn lại khi vị trí đổi, để danh sách không bị giật
  if (dropZone.parentElement !== list || dropZone.nextElementSibling !== next) {
    list.insertBefore(dropZone, next);
  }
}

function dropTask(event, columnId) {
  if (!state.draggingId) return;
  event.preventDefault();
  const taskId = state.draggingId;
  const beforeId = dropZone.nextElementSibling?.dataset.task ?? null;
  const column = storage.getById("columns", columnId);
  const task = storage.getById("tasks", taskId);
  state.draggingId = null;
  dropZone.remove();

  if (!task || !column) return;
  const label =
    task.columnId === columnId
      ? `đổi vị trí "${task.title}"`
      : `chuyển "${task.title}" sang ${column.title}`;
  const moved = change(label, () => placeTask(taskId, columnId, beforeId));
  if (moved && task.columnId !== columnId) {
    toast(`Đã chuyển "${task.title}" sang ${column.title}.`, {
      type: "success",
    });
  }
}

// Kéo ra khỏi vùng các cột: bỏ ô "Thả vào đây"
boardArea.addEventListener("dragleave", (event) => {
  if (!boardArea.contains(event.relatedTarget)) dropZone.remove();
});

/* ---------------------------------------------------------
   7. Modal tạo, sửa task
   --------------------------------------------------------- */

const taskForm = $("#task-form form");
const titleInput = $("#task-title");
const titleError = $("#task-title-error");

function checkboxOption(value, text, checked) {
  return el(
    "label",
    { className: "checkbox" },
    el("input", { type: "checkbox", value, checked }),
    text,
  );
}

const checkedValues = (container) =>
  [...container.querySelectorAll("input:checked")].map((input) => input.value);

function showTitleError(message) {
  titleInput.setCustomValidity(message);
  titleInput.setAttribute("aria-invalid", String(Boolean(message)));
  titleError.textContent = message;
  titleError.hidden = !message;
}

function openTaskForm(taskId = null, columnId = null) {
  const task = taskId ? storage.getById("tasks", taskId) : null;
  const columns = boardColumns();
  state.editingId = task?.id ?? null;

  taskForm.reset();
  showTitleError("");
  $("#task-form-title").textContent = task ? "Sửa task" : "Tạo task";

  titleInput.value = task?.title ?? "";
  $("#task-desc").value = task?.description ?? "";
  $("#task-due").value = task?.dueDate ?? "";
  $("#task-priority").value = task?.priority ?? "medium";

  $("#task-column").replaceChildren(
    ...columns.map((c) => el("option", { value: c.id }, c.title)),
  );
  $("#task-column").value = task?.columnId ?? columnId ?? columns[0].id;

  $("#task-labels").replaceChildren(
    ...storage
      .getAll("labels")
      .map((label) =>
        checkboxOption(
          label.id,
          label.name,
          task?.labelIds.includes(label.id) ?? false,
        ),
      ),
  );

  // Người đã được giao vẫn hiện, kể cả khi tài khoản đã bị khóa
  const assigned = task?.assigneeIds ?? [];
  const people = storage.query(
    "users",
    (user) =>
      assigned.includes(user.id) ||
      (user.role === "member" && user.status === "active"),
  );
  $("#task-assignees").replaceChildren(
    ...people.map((user) =>
      checkboxOption(user.id, shortName(user.name), assigned.includes(user.id)),
    ),
  );

  const color = task?.color ?? "default";
  taskForm.elements["card-color"].value = color;

  openModal("#task-form");
  titleInput.focus();
}

// Khoảng trắng vẫn qua được thuộc tính required và minlength, nên kiểm tra lại
function validateTitle() {
  const length = titleInput.value.trim().length;
  if (length === 0) return "Tiêu đề không được để trống.";
  if (length < 3) return "Tiêu đề cần ít nhất 3 ký tự.";
  return "";
}

// Trình duyệt tự kiểm tra trước khi phát sự kiện submit; sự kiện invalid
// giúp hiện cùng câu báo lỗi ngay dưới ô nhập
titleInput.addEventListener("invalid", () => showTitleError(validateTitle()));
titleInput.addEventListener("input", () => showTitleError(""));

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = validateTitle();
  showTitleError(message);
  if (message) {
    titleInput.reportValidity();
    return;
  }

  const columnId = $("#task-column").value;
  const data = {
    title: titleInput.value.trim().replace(/\s+/g, " "),
    description: $("#task-desc").value.trim(),
    dueDate: $("#task-due").value || null,
    priority: $("#task-priority").value,
    labelIds: checkedValues($("#task-labels")),
    assigneeIds: checkedValues($("#task-assignees")),
    color: taskForm.elements["card-color"].value,
  };

  let taskId = state.editingId;
  const label = `${taskId ? "sửa" : "tạo"} task "${data.title}"`;
  const saved = change(label, () => {
    if (taskId) {
      const columnChanged =
        storage.getById("tasks", taskId)?.columnId !== columnId;
      storage.update("tasks", taskId, data);
      if (columnChanged) placeTask(taskId, columnId);
    } else {
      taskId = storage.insert("tasks", {
        boardId: state.boardId,
        columnId,
        ...data,
        order: columnTasks(columnId).length,
      }).id;
      placeTask(taskId, columnId);
    }
  });
  if (!saved) return; // giữ form để người dùng không mất nội dung đã nhập

  closeModal();
  const hidden = !boardArea.querySelector(`[data-task="${taskId}"]`);
  toast(
    `${state.editingId ? "Đã cập nhật" : "Đã tạo"} "${data.title}".` +
      (hidden ? " Task đang bị ẩn vì không khớp bộ lọc." : ""),
    { type: "success" },
  );
});

/* ---------------------------------------------------------
   8. Modal chi tiết task, checklist
   --------------------------------------------------------- */

function renderDetail() {
  const task = storage.getById("tasks", state.detailId);
  if (!task) {
    closeModal();
    return;
  }
  const column = storage.getById("columns", task.columnId);
  const overdue = isOverdue(task, doneColumnIds());

  $("#detail-column").textContent = `Trong cột ${column.title}`;
  $("#task-detail-title").textContent = task.title;
  $("#detail-due").textContent = task.dueDate
    ? formatDate(task.dueDate) + (overdue ? " (quá hạn)" : "")
    : "Chưa có hạn";
  $("#detail-priority").textContent = PRIORITY_LABEL[task.priority];
  $("#detail-assignees").textContent =
    task.assigneeIds
      .map((id) => storage.getById("users", id))
      .filter(Boolean)
      .map((user) => shortName(user.name))
      .join(", ") || "Chưa giao";

  const labels = task.labelIds
    .map((id) => storage.getById("labels", id))
    .filter(Boolean);
  $("#detail-labels").replaceChildren(...labels.map(labelChip));
  $("#detail-labels").hidden = labels.length === 0;
  $("#detail-desc").textContent = task.description || "Chưa có mô tả.";

  renderChecklist(task.id);
}

function renderChecklist(taskId) {
  const subtasks = taskSubtasks(taskId);
  const doneCount = subtasks.filter((s) => s.done).length;
  const percent = subtasks.length
    ? Math.round((doneCount / subtasks.length) * 100)
    : 0;

  $("#checklist-count").textContent = subtasks.length
    ? `${doneCount}/${subtasks.length} · ${percent}%`
    : "Chưa có việc nhỏ";
  const progress = $("#checklist-progress");
  progress.hidden = subtasks.length === 0;
  progress.setAttribute("aria-valuenow", percent);
  progress.firstElementChild.style.width = `${percent}%`;

  const items = $("#checklist-items");
  const focusKey = items.contains(document.activeElement)
    ? document.activeElement.dataset.focusKey
    : null;
  items.replaceChildren(
    ...subtasks.map((subtask) =>
      el(
        "li",
        { className: "checklist__item" },
        el(
          "label",
          { className: "checkbox" },
          el("input", {
            type: "checkbox",
            checked: subtask.done,
            "data-focus-key": `subtask:${subtask.id}`,
            onChange: (event) => {
              const done = event.currentTarget.checked;
              change(
                `${done ? "đánh dấu xong" : "bỏ đánh dấu"} "${subtask.title}"`,
                () => storage.update("subtasks", subtask.id, { done }),
              );
              renderChecklist(taskId);
            },
          }),
          el(
            "span",
            { className: subtask.done ? "checklist__done" : null },
            subtask.title,
          ),
        ),
        el(
          "button",
          {
            className: "btn btn--icon btn--sm btn--ghost",
            type: "button",
            "aria-label": `Xóa việc nhỏ ${subtask.title}`,
            onClick: () => {
              change(`xóa việc nhỏ "${subtask.title}"`, () =>
                storage.remove("subtasks", subtask.id),
              );
              renderChecklist(taskId);
              $("#new-subtask").focus();
            },
          },
          "×",
        ),
      ),
    ),
  );
  focusByKey(focusKey);
}

function openDetail(taskId) {
  state.detailId = taskId;
  $("#new-subtask").value = "";
  renderDetail();
  openModal("#task-detail");
  $("#detail-edit").focus();
}

$(".checklist__add").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#new-subtask");
  const title = input.value.trim().replace(/\s+/g, " ");
  if (!title) {
    input.value = "";
    input.reportValidity();
    return;
  }
  const last = taskSubtasks(state.detailId).at(-1);
  const saved = change(`thêm việc nhỏ "${title}"`, () =>
    storage.insert("subtasks", {
      taskId: state.detailId,
      title,
      done: false,
      order: last ? last.order + 1 : 0,
    }),
  );
  if (saved) input.value = "";
  renderChecklist(state.detailId);
});

$("#detail-edit").addEventListener("click", () => openTaskForm(state.detailId));

$("#detail-delete").addEventListener("click", () => {
  const task = storage.getById("tasks", state.detailId);
  if (!task) return;
  const count = taskSubtasks(task.id).length;
  confirmDelete({
    title: `Xóa "${task.title}"?`,
    text: count
      ? `Task và ${count} việc nhỏ trong checklist sẽ bị xóa.`
      : "Task sẽ bị xóa khỏi board.",
    action: () => {
      const removed = change(`xóa task "${task.title}"`, () =>
        storage.remove("tasks", task.id),
      );
      if (removed) toastDeleted(`Đã xóa "${task.title}".`);
    },
  });
});

/* ---------------------------------------------------------
   9. Modal đổi tên board, thêm và sửa cột, xác nhận xóa
   --------------------------------------------------------- */

$("#board-rename").addEventListener("click", () => {
  $("#board-name").value = currentBoard().title;
  openModal("#board-form");
  $("#board-name").select();
});

$("#board-form form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = readName($("#board-name"));
  if (!title) return;
  const saved = change(`đổi tên board thành "${title}"`, () =>
    storage.update("boards", state.boardId, { title }),
  );
  if (saved) {
    closeModal();
    toast("Đã đổi tên board.", { type: "success" });
  }
});

function openColumnForm(columnId) {
  const columns = boardColumns();
  const index = columns.findIndex((c) => c.id === columnId);
  state.columnId = columnId;

  $("#column-form-title").textContent = columnId ? "Sửa cột" : "Thêm cột";
  $("#column-name").value = columnId ? columns[index].title : "";
  $("#column-tools").hidden = !columnId;
  $("#column-left").disabled = index <= 0;
  $("#column-right").disabled = index === columns.length - 1;
  $("#column-delete").disabled = columns.length === 1; // board cần ít nhất một cột

  openModal("#column-form");
  $("#column-name").select();
}

$("#column-form form").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = readName($("#column-name"));
  if (!title) return;

  const label = state.columnId
    ? `đổi tên cột thành "${title}"`
    : `thêm cột "${title}"`;
  const saved = change(label, () => {
    if (state.columnId) {
      storage.update("columns", state.columnId, { title });
      return;
    }
    // Cột mới đứng trước cột hoàn thành, để các task ở cột cuối
    // vẫn được tính là đã xong
    const columns = boardColumns();
    const column = storage.insert("columns", {
      boardId: state.boardId,
      title,
      order: columns.length,
    });
    const at = columns.length > 1 ? columns.length - 1 : columns.length;
    columns.splice(at, 0, column);
    saveOrder("columns", columns);
  });
  if (!saved) return;
  closeModal();
  toast(state.columnId ? "Đã đổi tên cột." : `Đã thêm cột "${title}".`, {
    type: "success",
  });
});

function shiftColumn(step) {
  const columns = boardColumns();
  const from = columns.findIndex((c) => c.id === state.columnId);
  const to = from + step;
  if (from === -1 || to < 0 || to >= columns.length) return;
  const [column] = columns.splice(from, 1);
  columns.splice(to, 0, column);
  change(`đổi vị trí cột "${column.title}"`, () =>
    saveOrder("columns", columns),
  );
  // Modal vẫn mở để bấm tiếp; cập nhật nút theo vị trí mới
  $("#column-left").disabled = to === 0;
  $("#column-right").disabled = to === columns.length - 1;
  toast(`Cột "${column.title}" ở vị trí ${to + 1} trên ${columns.length}.`);
}
$("#column-left").addEventListener("click", () => shiftColumn(-1));
$("#column-right").addEventListener("click", () => shiftColumn(1));

$("#column-delete").addEventListener("click", () => {
  const column = storage.getById("columns", state.columnId);
  const count = columnTasks(column.id).length;
  confirmDelete({
    title: `Xóa cột "${column.title}"?`,
    text: count
      ? `${count} task trong cột cũng bị xóa. Chuyển task sang cột khác trước nếu muốn giữ lại.`
      : "Cột chưa có task nào.",
    action: () => {
      const removed = change(`xóa cột "${column.title}"`, () =>
        storage.remove("columns", column.id),
      );
      if (removed) toastDeleted(`Đã xóa cột "${column.title}".`);
    },
  });
});

function confirmDelete({ title, text, action }) {
  state.onConfirm = action;
  $("#confirm-title").textContent = title;
  $("#confirm-desc").textContent = text;
  openModal("#confirm-delete");
  $("#confirm-ok").focus();
}

$("#confirm-ok").addEventListener("click", () => {
  const action = state.onConfirm;
  state.onConfirm = null;
  closeModal();
  action?.();
});

/* ---------------------------------------------------------
   10. Sự kiện và khởi động trang
   --------------------------------------------------------- */

filterForm.addEventListener("submit", (event) => event.preventDefault());
filterForm.addEventListener("input", render);
// Sự kiện reset phát trước khi các ô trở về mặc định, nên chờ một nhịp
filterForm.addEventListener("reset", () => setTimeout(render));

$('.board-bar a[href="#task-form"]').addEventListener("click", (event) => {
  event.preventDefault();
  openTaskForm();
});

$("#board-undo").addEventListener("click", () => travel("undo"));
$("#board-redo").addEventListener("click", () => travel("redo"));

// Dữ liệu thay đổi ở một tab khác: vẽ lại board đang xem
window.addEventListener("storage", (event) => {
  if (!event.key?.startsWith("nextup.") || event.key === "nextup.theme") return;
  // Hoàn tác khôi phục bản chụp cũ nên sẽ ghi đè thay đổi của tab kia
  actions.clear();
  render();
  if ($("#task-detail:target")) renderDetail();
});

loadPage(boardArea, () => {
  closeModal(); // mở trang với #task-form trên URL: chưa có dữ liệu để hiện

  const params = new URLSearchParams(location.search);
  const board = findBoard();
  state.boardId = board?.id ?? null;
  render();
  if (!board) return;

  bindShortcuts({
    undo: () => travel("undo"),
    redo: () => travel("redo"),
    create: () => openTaskForm(),
  });

  // Ghi id lên URL để tải lại, gửi link hay Export đều đúng board này.
  // Bỏ task khỏi URL để lần tải lại sau không tự mở chi tiết nữa.
  const taskId = params.get("task");
  history.replaceState(null, "", `?id=${encodeURIComponent(board.id)}`);
  const task = taskId ? storage.getById("tasks", taskId) : null;
  if (task?.boardId === board.id) openDetail(task.id);
  else if (taskId) toast("Task không còn trên board này.", { type: "danger" });
});
