/* =========================================================
   io.js: xuất và nhập board dạng JSON (board.html), STT 33

   1. Định dạng tệp và giới hạn
   2. Xuất: board đang mở -> tệp .json tải về máy
   3. Kiểm tra tệp nhập: sai chỗ nào báo đúng chỗ đó
   4. Nhập: tạo một board MỚI, không ghi đè board đang có
   5. Gắn sự kiện cho hai nút Import JSON và Export JSON

   Tệp nhập do người dùng chọn nên không đáng tin: chỉ các trường đã
   kiểm tra ở mục 3 mới được lưu, mã id luôn được tạo lại.
   ========================================================= */

import * as storage from "../core/storage.js";
import { el, toast, toastNextPage } from "../core/ui.js";
import { normalize, toIso, todayIso, visibleBoards } from "../core/utils.js";

/* ---------------------------------------------------------
   1. Định dạng tệp và giới hạn
   {
     "app": "nextUP", "version": 1, "exportedAt": "2026-12-31",
     "board": {...}, "columns": [...], "tasks": [...],
     "subtasks": [...], "labels": [...]
   }
   --------------------------------------------------------- */

const APP = "nextUP";
const VERSION = 1; // tăng số này khi đổi định dạng tệp

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB
const MAX_ITEMS = { columns: 20, tasks: 1000, subtasks: 5000, labels: 50 };

// Giới hạn chữ giống thuộc tính maxlength trong board.html và boards.html
const MAX_TEXT = {
  board: 60,
  column: 60,
  task: 100,
  description: 500,
  subtask: 100,
  label: 40,
};

const PRIORITIES = ["high", "medium", "low"];
const LABEL_COLORS = ["blue", "green", "amber", "red", "purple", "teal"];
const CARD_COLORS = ["default", ...LABEL_COLORS];
const ACCENTS = ["default", "accent", "accent-alt"];

/* ---------------------------------------------------------
   2. Xuất
   --------------------------------------------------------- */

// Board đang mở lấy theo ?id=; không có id thì lấy board đầu tiên được xem
function currentBoard() {
  const boards = visibleBoards();
  const id = new URLSearchParams(location.search).get("id");
  return (id ? boards.find((board) => board.id === id) : boards[0]) ?? null;
}

const byOrder = (a, b) => a.order - b.order;

function buildExport(board) {
  const inBoard = (record) => record.boardId === board.id;
  const columns = storage.query("columns", inBoard).sort(byOrder);
  const tasks = storage.query("tasks", inBoard).sort(byOrder);

  const taskIds = new Set(tasks.map((task) => task.id));
  const labelIds = new Set(tasks.flatMap((task) => task.labelIds));

  return {
    app: APP,
    version: VERSION,
    exportedAt: todayIso(),
    board,
    columns,
    tasks,
    subtasks: storage.query("subtasks", (s) => taskIds.has(s.taskId)),
    labels: storage.query("labels", (label) => labelIds.has(label.id)),
  };
}

// "Đồ án Front-End" -> "nextup-do-an-front-end-2026-12-31.json"
function fileName(title) {
  const slug = normalize(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `nextup-${slug || "board"}-${todayIso()}.json`;
}

function download(name, text) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  el("a", { href: url, download: name }).click();
  // Chờ trình duyệt bắt đầu tải rồi mới giải phóng bộ nhớ
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportBoard() {
  const board = currentBoard();
  if (!board) throw new ImportExportError("Không tìm thấy board để xuất.");
  const data = buildExport(board);
  download(fileName(board.title), JSON.stringify(data, null, 2));
  toast(`Đã xuất board "${board.title}" (${data.tasks.length} task).`, {
    type: "success",
  });
}

/* ---------------------------------------------------------
   3. Kiểm tra tệp nhập
   Mỗi hàm trả về giá trị đã kiểm tra, hoặc ném ImportExportError
   với câu báo lỗi cho người dùng.
   --------------------------------------------------------- */

class ImportExportError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImportExportError";
  }
}

function check(condition, message) {
  if (!condition) throw new ImportExportError(message);
}

const isObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readText(value, max, where) {
  const text = typeof value === "string" ? value.trim() : "";
  check(text, `${where} thiếu tên hoặc tiêu đề.`);
  check(text.length <= max, `${where} có tên dài quá ${max} ký tự.`);
  return text;
}

function readChoice(value, choices, where, field) {
  check(choices.includes(value), `${where} có ${field} không hợp lệ.`);
  return value;
}

// "2027-02-30" đúng dạng nhưng không có thật: đổi sang Date rồi so lại
function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  return toIso(new Date(year, month - 1, day)) === value;
}

const readIdList = (value) =>
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];

// Đọc một danh sách: đúng kiểu, không quá dài, mã id có và không trùng.
// read(item, where) kiểm tra từng phần tử, where là "Task 3", "Cột 1"...
function readList(data, key, name, read) {
  const list = data[key] ?? [];
  check(Array.isArray(list), `Mục "${key}" trong tệp không phải danh sách.`);
  check(
    list.length <= MAX_ITEMS[key],
    `Tệp có quá nhiều ${name.toLowerCase()} (tối đa ${MAX_ITEMS[key]}).`,
  );
  const seen = new Set();
  return list.map((item, index) => {
    const where = `${name} ${index + 1}`;
    check(isObject(item), `${where} không đúng định dạng.`);
    check(typeof item.id === "string" && item.id, `${where} thiếu mã id.`);
    check(!seen.has(item.id), `${where} trùng mã id "${item.id}".`);
    seen.add(item.id);
    return {
      id: item.id,
      order: Number.isFinite(item.order) ? item.order : index,
      ...read(item, where),
    };
  });
}

function parseBoardFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportExportError("Tệp không phải JSON hợp lệ.");
  }
  check(
    isObject(data) && data.app === APP && isObject(data.board),
    "Tệp này không phải board được xuất từ nextUP.",
  );
  check(
    data.version === VERSION,
    `Phiên bản tệp (${data.version}) chưa được hỗ trợ.`,
  );

  const board = {
    title: readText(data.board.title, MAX_TEXT.board, "Board"),
    accent: ACCENTS.includes(data.board.accent) ? data.board.accent : "default",
  };
  if (typeof data.board.description === "string") {
    board.description = data.board.description.slice(0, 200);
  }

  const columns = readList(data, "columns", "Cột", (item, where) => ({
    title: readText(item.title, MAX_TEXT.column, where),
  }));
  check(columns.length > 0, "Board trong tệp không có cột nào.");
  const columnIds = new Set(columns.map((column) => column.id));

  const labels = readList(data, "labels", "Nhãn", (item, where) => ({
    name: readText(item.name, MAX_TEXT.label, where),
    color: readChoice(item.color, LABEL_COLORS, where, "màu"),
  }));

  const tasks = readList(data, "tasks", "Task", (item, where) => {
    check(
      columnIds.has(item.columnId),
      `${where} nằm ở cột không có trong tệp.`,
    );
    const dueDate = item.dueDate ?? null;
    check(
      dueDate === null || isRealDate(dueDate),
      `${where} có hạn chót không hợp lệ.`,
    );
    const description =
      typeof item.description === "string" ? item.description : "";
    check(
      description.length <= MAX_TEXT.description,
      `${where} có mô tả dài quá ${MAX_TEXT.description} ký tự.`,
    );
    const task = {
      columnId: item.columnId,
      title: readText(item.title, MAX_TEXT.task, where),
      description,
      dueDate,
      priority: readChoice(item.priority, PRIORITIES, where, "độ ưu tiên"),
      color: readChoice(item.color ?? "default", CARD_COLORS, where, "màu"),
      labelIds: readIdList(item.labelIds),
      assigneeIds: readIdList(item.assigneeIds),
    };
    if (isRealDate(item.createdAt)) task.createdAt = item.createdAt;
    return task;
  });
  const taskIds = new Set(tasks.map((task) => task.id));

  const subtasks = readList(data, "subtasks", "Sub-task", (item, where) => {
    check(taskIds.has(item.taskId), `${where} thuộc task không có trong tệp.`);
    return {
      taskId: item.taskId,
      title: readText(item.title, MAX_TEXT.subtask, where),
      done: item.done === true,
    };
  });

  return { board, columns, labels, tasks, subtasks };
}

/* ---------------------------------------------------------
   4. Nhập
   --------------------------------------------------------- */

// Trùng tên board đang có thì thêm số: "Đồ án" -> "Đồ án (2)"
function uniqueTitle(title) {
  const used = new Set(visibleBoards().map((board) => board.title));
  let result = title;
  for (let n = 2; used.has(result); n += 1) {
    const suffix = ` (${n})`;
    result = title.slice(0, MAX_TEXT.board - suffix.length) + suffix;
  }
  return result;
}

// Đánh lại order thành 0, 1, 2... theo thứ tự trong tệp
const reorder = (records) =>
  [...records].sort(byOrder).map((record, order) => ({ ...record, order }));

// Lưu nhiều bản ghi với mã id mới; trả về bảng tra mã cũ -> mã mới
function insertWithNewIds(entity, records) {
  const saved = storage.insertMany(
    entity,
    records.map(({ id, ...rest }) => rest),
  );
  return new Map(records.map((record, i) => [record.id, saved[i].id]));
}

// Nhãn dùng chung cho mọi board: nhãn trùng tên thì dùng lại, chưa có thì tạo
function importLabels(labels) {
  const existing = new Map(
    storage.getAll("labels").map((label) => [normalize(label.name), label.id]),
  );
  const known = labels.filter((label) => existing.has(normalize(label.name)));
  const missing = labels.filter((label) => !known.includes(label));
  const created = insertWithNewIds(
    "labels",
    missing.map(({ order, ...label }) => label),
  );
  const map = new Map([
    ...known.map((label) => [label.id, existing.get(normalize(label.name))]),
    ...created,
  ]);
  return { map, createdIds: [...created.values()] };
}

function saveBoard({ board, columns, labels, tasks, subtasks }) {
  // Người nhập là chủ board mới. Khi chưa có phiên đăng nhập (trước khi có
  // auth.js) thì lấy chủ của board đang mở
  const ownerId = storage.getSession()?.userId ?? currentBoard()?.ownerId;
  check(ownerId, "Hãy đăng nhập để nhập board.");

  const userIds = new Set(storage.getAll("users").map((user) => user.id));
  let boardId = null;
  let createdLabels = [];

  try {
    const saved = storage.insert("boards", {
      ...board,
      title: uniqueTitle(board.title),
      ownerId,
    });
    boardId = saved.id;

    const columnMap = insertWithNewIds(
      "columns",
      reorder(columns).map((column) => ({ ...column, boardId })),
    );
    const labelResult = importLabels(labels);
    createdLabels = labelResult.createdIds;

    // Thứ tự task tính riêng trong từng cột
    const orderedTasks = columns.flatMap((column) =>
      reorder(tasks.filter((task) => task.columnId === column.id)),
    );
    const taskMap = insertWithNewIds(
      "tasks",
      orderedTasks.map((task) => ({
        ...task,
        boardId,
        columnId: columnMap.get(task.columnId),
        labelIds: task.labelIds
          .filter((id) => labelResult.map.has(id))
          .map((id) => labelResult.map.get(id)),
        assigneeIds: task.assigneeIds.filter((id) => userIds.has(id)),
      })),
    );
    insertWithNewIds(
      "subtasks",
      subtasks.map((s) => ({ ...s, taskId: taskMap.get(s.taskId) })),
    );
    return saved;
  } catch (error) {
    // Lỗi giữa chừng (ví dụ bộ nhớ trình duyệt đầy): xóa phần đã lưu,
    // để không còn board thiếu dữ liệu
    if (boardId) storage.remove("boards", boardId);
    createdLabels.forEach((id) => storage.remove("labels", id));
    throw error;
  }
}

async function importFile(file) {
  check(file.size <= MAX_FILE_SIZE, "Tệp quá lớn (tối đa 1 MB).");
  const data = parseBoardFile(await file.text());
  const board = saveBoard(data);
  toastNextPage(`Đã nhập board "${board.title}" (${data.tasks.length} task).`, {
    type: "success",
  });
  location.href = `board.html?id=${encodeURIComponent(board.id)}`;
}

/* ---------------------------------------------------------
   5. Gắn sự kiện
   --------------------------------------------------------- */

// Chạy một thao tác sau khi dữ liệu sẵn sàng, báo lỗi bằng toast
async function run(action) {
  try {
    await storage.init();
    await action();
  } catch (error) {
    const known = ["ImportExportError", "StorageError"].includes(error.name);
    if (!known) console.error(error);
    toast(known ? error.message : "Đã có lỗi khi xử lý tệp.", {
      type: "danger",
      duration: 6000,
    });
  }
}

const importButton = document.querySelector("#board-import");
const exportButton = document.querySelector("#board-export");

if (importButton && exportButton) {
  // Ô chọn tệp ẩn: nút Import JSON mở hộp thoại chọn tệp của hệ điều hành
  const picker = el("input", {
    type: "file",
    accept: ".json,application/json",
    hidden: true,
    "aria-label": "Chọn tệp JSON để nhập",
  });
  importButton.after(picker);

  importButton.addEventListener("click", () => picker.click());
  picker.addEventListener("change", () => {
    const [file] = picker.files;
    if (!file) return;
    run(async () => importFile(file)).then(() => {
      picker.value = ""; // để chọn lại đúng tệp đó vẫn có sự kiện change
    });
  });

  exportButton.addEventListener("click", () => run(exportBoard));
}
