/* =========================================================
   storage.js: lớp dữ liệu của nextUP (SWE1208E, Nhóm 1)
   Đây là module DUY NHẤT đọc và ghi dữ liệu. Các module khác
   (board.js, auth.js, admin.js...) chỉ gọi các hàm export bên dưới,
   nên nếu sau này đổi localStorage sang API thật thì chỉ sửa file này.

   Cách hoạt động (báo cáo mục 3.2.3):
   - Lần chạy đầu: đọc 6 tệp data/*.json bằng fetch() và chép vào localStorage
   - Từ đó về sau: mọi thao tác đọc, ghi đều đi qua localStorage
   - Khóa bị thiếu hoặc nội dung hỏng (không parse được, không phải mảng):
     nạp lại dữ liệu mẫu của khóa đó và báo về cho trang (NFR-06)

   Khóa localStorage (báo cáo Bảng 3.3):
   nextup.users, nextup.boards, nextup.columns, nextup.tasks,
   nextup.subtasks, nextup.labels, nextup.session, nextup.theme

   Module không thao tác DOM: trang gọi init() tự hiển thị
   trạng thái đang tải, lỗi và rỗng.
   ========================================================= */

/* ---------------------------------------------------------
   1. Hằng số
   --------------------------------------------------------- */

const PREFIX = "nextup.";

// Sáu thực thể, mỗi thực thể một tệp JSON và một khóa localStorage
export const ENTITIES = [
  "users",
  "boards",
  "columns",
  "tasks",
  "subtasks",
  "labels",
];

// Tiền tố mã định danh: u1, b1, c1, t1, s1, l1 (báo cáo mục 3.2.2)
const ID_PREFIX = {
  users: "u",
  boards: "b",
  columns: "c",
  tasks: "t",
  subtasks: "s",
  labels: "l",
};

const SESSION_KEY = PREFIX + "session";
const THEME_KEY = PREFIX + "theme";

// Đường dẫn tính theo vị trí của file này (js/core/), nên trang nằm
// ở thư mục nào cũng tìm đúng data/
const SEED_URL = (entity) =>
  new URL(`../../data/${entity}.json`, import.meta.url);

/* ---------------------------------------------------------
   2. Lỗi riêng của lớp dữ liệu
   Trang bắt StorageError để hiện thông báo thân thiện
   --------------------------------------------------------- */

export class StorageError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "StorageError";
    this.cause = cause;
  }
}

/* ---------------------------------------------------------
   3. Đọc, ghi localStorage ở mức thấp
   --------------------------------------------------------- */

// Trả về mảng, hoặc null nếu khóa chưa có hay nội dung hỏng
function readArray(entity) {
  const raw = localStorage.getItem(PREFIX + entity);
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function writeArray(entity, records) {
  try {
    localStorage.setItem(PREFIX + entity, JSON.stringify(records));
  } catch (error) {
    // Thường gặp nhất: QuotaExceededError khi bộ nhớ trình duyệt đầy
    throw new StorageError("Không lưu được dữ liệu vào trình duyệt.", error);
  }
}

function assertEntity(entity) {
  if (!ENTITIES.includes(entity)) {
    throw new StorageError(`Không có thực thể "${entity}".`);
  }
}

/* ---------------------------------------------------------
   4. Nạp dữ liệu mẫu
   --------------------------------------------------------- */

async function fetchSeed(entity) {
  let response;
  try {
    response = await fetch(SEED_URL(entity));
  } catch (error) {
    // fetch chỉ báo lỗi khi không có mạng hoặc bị chặn (ví dụ mở bằng file://)
    throw new StorageError(
      "Không tải được dữ liệu mẫu. Hãy mở trang qua Live Server hoặc GitHub Pages.",
      error,
    );
  }
  // fetch không coi HTTP 404, 500 là lỗi, nên phải tự kiểm tra
  if (!response.ok) {
    throw new StorageError(
      `Không tải được data/${entity}.json (HTTP ${response.status}).`,
    );
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new StorageError(`data/${entity}.json không phải là một mảng.`);
  }
  return data;
}

/**
 * Chuẩn bị dữ liệu trước khi trang dùng. Gọi một lần khi trang tải:
 *
 *   showLoading();
 *   try {
 *     const { recovered } = await storage.init();
 *     if (recovered.length) showNotice("Dữ liệu lỗi đã được khôi phục.");
 *     render();
 *   } catch (error) {
 *     showError(error.message); // kèm nút Thử lại gọi lại init()
 *   }
 *
 * Trả về { seeded, recovered }:
 * - seeded: thực thể vừa nạp từ JSON vì chưa có trong localStorage
 * - recovered: thực thể có dữ liệu hỏng, đã nạp lại từ JSON
 */
export async function init() {
  const seeded = [];
  const recovered = [];

  const missing = ENTITIES.filter((entity) => {
    const hasKey = localStorage.getItem(PREFIX + entity) !== null;
    if (readArray(entity) !== null) return false;
    (hasKey ? recovered : seeded).push(entity);
    return true;
  });

  // Tải song song các tệp còn thiếu; một tệp lỗi thì cả lần init lỗi
  const seeds = await Promise.all(missing.map(fetchSeed));
  missing.forEach((entity, i) => writeArray(entity, seeds[i]));

  return { seeded, recovered };
}

/**
 * Xóa toàn bộ dữ liệu và nạp lại từ JSON mẫu.
 * Phiên đăng nhập và giao diện sáng tối được giữ nguyên.
 */
export async function reset() {
  ENTITIES.forEach((entity) => localStorage.removeItem(PREFIX + entity));
  return init();
}

/* ---------------------------------------------------------
   5. Đọc dữ liệu
   --------------------------------------------------------- */

// Mọi hàm đọc trả về bản sao, nên trang sửa đối tượng nhận được
// cũng không làm thay đổi dữ liệu đã lưu khi chưa gọi update()
const copy = (value) => structuredClone(value);

export function getAll(entity) {
  assertEntity(entity);
  const records = readArray(entity);
  if (records === null) {
    throw new StorageError("Dữ liệu chưa sẵn sàng. Hãy gọi init() trước.");
  }
  return copy(records);
}

export function getById(entity, id) {
  return getAll(entity).find((record) => record.id === id) ?? null;
}

// Lọc theo điều kiện, ví dụ: query("tasks", (t) => t.boardId === "b1")
export function query(entity, predicate) {
  return getAll(entity).filter(predicate);
}

/* ---------------------------------------------------------
   6. Ghi dữ liệu (CRUD)
   --------------------------------------------------------- */

// Mã mới = tiền tố + (số lớn nhất đang có + 1), ví dụ t25 -> t26
function nextId(entity, records) {
  const prefix = ID_PREFIX[entity];
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  const max = records.reduce((highest, record) => {
    const match = pattern.exec(record.id);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return prefix + (max + 1);
}

// Ngày hôm nay theo giờ máy. Không dùng toISOString() vì đó là giờ UTC: ở
// Việt Nam trước 7 giờ sáng sẽ ra ngày hôm trước. (utils.js có hàm tương tự
// nhưng utils.js import file này, nên không import ngược lại.)
function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Thêm một bản ghi. Mã id được tạo tự động nếu chưa có.
 * Trả về bản ghi đã lưu (có id).
 */
export function insert(entity, record) {
  const records = getAll(entity);
  const saved = { ...record, id: record.id ?? nextId(entity, records) };
  if (records.some((item) => item.id === saved.id)) {
    throw new StorageError(`Mã ${saved.id} đã tồn tại.`);
  }
  // Chỉ users, boards, tasks có trường createdAt (báo cáo Figure 3.2)
  if (["users", "boards", "tasks"].includes(entity) && !saved.createdAt) {
    saved.createdAt = today();
  }
  records.push(saved);
  writeArray(entity, records);
  touchBoard(entity, saved);
  return copy(saved);
}

/**
 * Thêm nhiều bản ghi trong một lần ghi, nhanh hơn gọi insert() nhiều lần.
 * Mã id luôn được tạo mới. Trả về các bản ghi đã lưu, đúng thứ tự truyền vào.
 */
export function insertMany(entity, newRecords) {
  if (newRecords.length === 0) return [];
  const records = getAll(entity);
  const firstNumber = Number(nextId(entity, records).slice(1));
  const saved = newRecords.map((record, i) => ({
    ...(["users", "boards", "tasks"].includes(entity) && {
      createdAt: today(),
    }),
    ...record,
    id: ID_PREFIX[entity] + (firstNumber + i),
  }));
  writeArray(entity, [...records, ...saved]);

  // Mỗi board liên quan chỉ cần cập nhật updatedAt một lần
  const parents = new Map(saved.map((r) => [r.boardId ?? r.taskId, r]));
  parents.forEach((record) => touchBoard(entity, record));
  return copy(saved);
}

/**
 * Sửa một bản ghi: chỉ các trường trong changes bị thay đổi.
 * Trả về bản ghi sau khi sửa.
 */
export function update(entity, id, changes) {
  const records = getAll(entity);
  const index = records.findIndex((record) => record.id === id);
  if (index === -1) {
    throw new StorageError(`Không tìm thấy ${id}.`);
  }
  records[index] = { ...records[index], ...changes, id };
  writeArray(entity, records);
  touchBoard(entity, records[index]);
  return copy(records[index]);
}

/**
 * Xóa một bản ghi và các bản ghi phụ thuộc vào nó:
 * - board  -> các cột, task và sub-task của board
 * - column -> các task và sub-task trong cột
 * - task   -> các sub-task
 * - label  -> gỡ khỏi labelIds của mọi task
 * - user   -> gỡ khỏi assigneeIds; board của user cũng bị xóa
 * Trả về true nếu có bản ghi bị xóa.
 */
export function remove(entity, id) {
  const records = getAll(entity);
  const target = records.find((record) => record.id === id);
  if (!target) return false;

  writeArray(
    entity,
    records.filter((record) => record.id !== id),
  );

  switch (entity) {
    case "users":
      query("boards", (b) => b.ownerId === id).forEach((b) =>
        remove("boards", b.id),
      );
      detachFromTasks("assigneeIds", id);
      break;
    case "boards":
      query("columns", (c) => c.boardId === id).forEach((c) =>
        remove("columns", c.id),
      );
      break;
    case "columns":
      query("tasks", (t) => t.columnId === id).forEach((t) =>
        remove("tasks", t.id),
      );
      touchBoard(entity, target);
      break;
    case "tasks":
      writeArray(
        "subtasks",
        getAll("subtasks").filter((s) => s.taskId !== id),
      );
      touchBoard(entity, target);
      break;
    case "subtasks":
      touchBoard(entity, target);
      break;
    case "labels":
      detachFromTasks("labelIds", id);
      break;
  }
  return true;
}

// Gỡ một mã khỏi mảng labelIds hoặc assigneeIds của mọi task
function detachFromTasks(field, id) {
  const tasks = getAll("tasks");
  tasks.forEach((task) => {
    task[field] = task[field].filter((value) => value !== id);
  });
  writeArray("tasks", tasks);
}

// Cập nhật updatedAt của board mỗi khi nội dung bên trong board thay đổi,
// để trang boards.html sắp xếp được theo "Mới cập nhật"
function touchBoard(entity, record) {
  let boardId = null;
  if (entity === "columns" || entity === "tasks") boardId = record.boardId;
  if (entity === "subtasks") {
    const task = readArray("tasks")?.find((t) => t.id === record.taskId);
    boardId = task?.boardId ?? null;
  }
  if (entity === "boards") boardId = record.id;
  if (!boardId) return;

  const boards = readArray("boards") ?? [];
  const board = boards.find((b) => b.id === boardId);
  if (board) {
    board.updatedAt = today();
    writeArray("boards", boards);
  }
}

/* ---------------------------------------------------------
   7. Chụp và khôi phục cả một board, dùng cho hoàn tác (history.js)
   --------------------------------------------------------- */

/**
 * Lấy toàn bộ dữ liệu của một board: board, cột, task và sub-task.
 * Trả về null khi board không còn tồn tại.
 */
export function getBoardData(boardId) {
  const board = getById("boards", boardId);
  if (!board) return null;
  const tasks = query("tasks", (t) => t.boardId === boardId);
  const taskIds = new Set(tasks.map((t) => t.id));
  return {
    boards: [board],
    columns: query("columns", (c) => c.boardId === boardId),
    tasks,
    subtasks: query("subtasks", (s) => taskIds.has(s.taskId)),
  };
}

/**
 * Đưa một board về đúng dữ liệu đã lấy bằng getBoardData(), kể cả khi board
 * đã bị xóa. Ghi đủ bốn khóa hoặc không ghi khóa nào: nếu lỗi giữa chừng thì
 * trả lại nội dung cũ.
 */
export function setBoardData(boardId, data) {
  const current = getBoardData(boardId);
  const entities = ["boards", "columns", "tasks", "subtasks"];
  const keys = entities.map((entity) => PREFIX + entity);
  const backup = keys.map((key) => localStorage.getItem(key));

  try {
    for (const entity of entities) {
      const oldIds = new Set(current?.[entity].map((record) => record.id));
      const records = getAll(entity);
      // Giữ vị trí của board trong danh sách; board đã xóa thì thêm vào cuối
      const found = records.findIndex((record) => oldIds.has(record.id));
      const others = records.filter((record) => !oldIds.has(record.id));
      const at = found === -1 ? others.length : found;
      writeArray(entity, others.toSpliced(at, 0, ...data[entity]));
    }
  } catch (error) {
    // Chỉ đụng tới khóa đã bị ghi; xóa trước để có đủ chỗ ghi lại bản cũ
    const changed = keys.filter((key, i) => {
      return localStorage.getItem(key) !== backup[i];
    });
    changed.forEach((key) => localStorage.removeItem(key));
    changed.forEach((key) => {
      localStorage.setItem(key, backup[keys.indexOf(key)]);
    });
    throw error;
  }
  touchBoard("boards", { id: boardId });
}

/* ---------------------------------------------------------
   8. Phiên đăng nhập và giao diện (khóa nextup.session, nextup.theme)
   --------------------------------------------------------- */

// Phiên chỉ lưu mã và vai trò, không lưu mật khẩu
export function getSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    return session?.userId ? session : null;
  } catch {
    return null;
  }
}

export function setSession(user) {
  const session = { userId: user.id, role: user.role };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function getTheme() {
  return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}

export function setTheme(theme) {
  localStorage.setItem(THEME_KEY, theme === "dark" ? "dark" : "light");
}
