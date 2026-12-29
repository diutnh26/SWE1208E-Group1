/* =========================================================
   admin.js: trang Quản trị hệ thống (admin.html), STT 28
   Yêu cầu: 
   - FR-22 (xem mọi board)
   - FR-32 (CRUD người dùng mẫu)
   - FR-33 (tìm kiếm, lọc, sắp xếp, phân trang danh sách người dùng)

   1. Trạng thái trang và hàm tiện ích
   2. Thẻ số liệu tổng quan
   3. Bảng người dùng: lọc, sắp xếp, phân trang
   4. Bảng tất cả board
   5. Modal thêm, sửa người dùng  (div#user-form)
   6. Modal xác nhận xóa  (div#delete-user)
   7. Tab, phím Esc và khởi động trang

   Modal vẫn mở bằng :target như Mốc 1 (đổi location.hash);
   JavaScript chỉ điền dữ liệu vào form trước khi mở.
   Việc chặn người không phải Admin do auth.js đảm nhận.
   ========================================================= */

import * as storage from "../core/storage.js";
import { el, loadPage, toast } from "../core/ui.js";

/* ---------------------------------------------------------
   1. Trạng thái trang và hàm tiện ích
   --------------------------------------------------------- */

const PAGE_SIZE = 5;
const DEFAULT_PASSWORD = "demo1234";

const state = {
  search: "",
  role: "all", // all | member | admin
  sort: "newest", // newest | name | boards
  page: 1,
  editingId: null, // null = đang thêm mới
  deletingId: null,
};

const $ = (selector) => document.querySelector(selector);

const ROLE_LABEL = { admin: "Admin", member: "Member" };
const STATUS_LABEL = { active: "Hoạt động", locked: "Tạm khóa" };

// "2026-11-20" -> "20/11/2026"
function formatDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

// Ngày hôm nay dạng "YYYY-MM-DD" theo giờ máy, để so với dueDate
function todayIso() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Bỏ dấu tiếng Việt để tìm "dieu tinh" vẫn ra "Diệu Tình"
function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

// Hai chữ cái đầu của hai từ cuối: "Hoàng Minh Hiếu" -> "MH"
function initials(name) {
  const words = name.trim().split(/\s+/).slice(-2);
  return words
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

// Tên ngắn gồm hai từ cuối: "Nguyễn Thị Diệu Tình" -> "Diệu Tình"
function shortName(name) {
  return name.trim().split(/\s+/).slice(-2).join(" ");
}

/**
 * Một task được tính là hoàn thành khi nằm ở cột cuối của board
 * (cột có order lớn nhất, thường là "Done").
 */
function doneColumnIds() {
  const lastByBoard = new Map();
  for (const column of storage.getAll("columns")) {
    const current = lastByBoard.get(column.boardId);
    if (!current || column.order > current.order) {
      lastByBoard.set(column.boardId, column);
    }
  }
  return new Set([...lastByBoard.values()].map((column) => column.id));
}

/* ---------------------------------------------------------
   2. Thẻ số liệu tổng quan
   Bốn thẻ theo thứ tự trong HTML: người dùng, board, task, quá hạn
   --------------------------------------------------------- */

function renderStats() {
  const users = storage.getAll("users");
  const boards = storage.getAll("boards");
  const tasks = storage.getAll("tasks");
  const done = doneColumnIds();
  const today = todayIso();

  const admins = users.filter((u) => u.role === "admin").length;
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const recentBoards = boards.filter((b) => b.updatedAt >= weekAgo).length;
  const doneTasks = tasks.filter((t) => done.has(t.columnId)).length;
  const percent = tasks.length
    ? Math.round((doneTasks / tasks.length) * 100)
    : 0;
  const overdue = tasks.filter(
    (t) => t.dueDate && t.dueDate < today && !done.has(t.columnId),
  ).length;

  const cards = document.querySelectorAll(".stat-card");
  const fill = (card, value, note) => {
    card.querySelector(".stat-card__value").textContent = value;
    card.querySelector(".stat-card__note").textContent = note;
  };
  fill(
    cards[0],
    users.length,
    `${users.length - admins} Member · ${admins} Admin`,
  );
  fill(cards[1], boards.length, `${recentBoards} board cập nhật tuần này`);
  fill(cards[2], tasks.length, `Hoàn thành ${percent}%`);
  fill(
    cards[3],
    overdue,
    overdue ? "Cần nhắc người phụ trách" : "Không có task quá hạn",
  );
}

/* ---------------------------------------------------------
   3. Bảng người dùng: lọc, sắp xếp, phân trang
   --------------------------------------------------------- */

function boardCountByOwner() {
  const counts = new Map();
  for (const board of storage.getAll("boards")) {
    counts.set(board.ownerId, (counts.get(board.ownerId) ?? 0) + 1);
  }
  return counts;
}

function visibleUsers(counts) {
  const keyword = normalize(state.search);
  const users = storage.getAll("users").filter((user) => {
    const matchesRole = state.role === "all" || user.role === state.role;
    const matchesText =
      !keyword ||
      normalize(user.name).includes(keyword) ||
      normalize(user.email).includes(keyword);
    return matchesRole && matchesText;
  });

  const byName = (a, b) => a.name.localeCompare(b.name, "vi");
  const compare = {
    newest: (a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    name: byName,
    boards: (a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || byName(a, b),
  };
  return users.sort(compare[state.sort]);
}

// Không cho xóa, hạ quyền hay khóa Admin đang hoạt động cuối cùng
function isLastActiveAdmin(user) {
  if (user.role !== "admin" || user.status !== "active") return false;
  return (
    storage.query("users", (u) => u.role === "admin" && u.status === "active")
      .length === 1
  );
}

function userRow(user, index, counts) {
  const session = storage.getSession();
  const canDelete = user.id !== session?.userId && !isLastActiveAdmin(user);

  const actions = el(
    "div",
    { className: "table__actions" },
    el(
      "button",
      {
        className: "btn btn--sm",
        type: "button",
        "aria-label": `Sửa ${user.name}`,
        onClick: () => openUserForm(user.id),
      },
      "Sửa",
    ),
    canDelete
      ? el(
          "button",
          {
            className: "btn btn--sm btn--danger",
            type: "button",
            "aria-label": `Xóa ${user.name}`,
            onClick: () => openDeleteDialog(user.id),
          },
          "Xóa",
        )
      : null,
  );

  return el(
    "tr",
    {},
    el(
      "td",
      {},
      el(
        "div",
        { className: "user-cell" },
        el(
          "span",
          { className: index % 2 ? "avatar avatar--alt" : "avatar" },
          initials(user.name),
        ),
        el(
          "div",
          {},
          el("p", { className: "user-cell__name" }, user.name),
          el("p", { className: "user-cell__email" }, user.email),
        ),
      ),
    ),
    el(
      "td",
      {},
      el(
        "span",
        { className: user.role === "admin" ? "chip chip--blue" : "chip" },
        ROLE_LABEL[user.role],
      ),
    ),
    el(
      "td",
      {},
      el(
        "span",
        {
          className:
            user.status === "active"
              ? "chip chip--success"
              : "chip chip--muted",
        },
        STATUS_LABEL[user.status],
      ),
    ),
    el("td", {}, String(counts.get(user.id) ?? 0)),
    el("td", {}, formatDate(user.createdAt)),
    el("td", {}, actions),
  );
}

function renderUsers() {
  const counts = boardCountByOwner();
  const users = visibleUsers(counts);
  const pages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);

  const start = (state.page - 1) * PAGE_SIZE;
  const pageUsers = users.slice(start, start + PAGE_SIZE);

  const tbody = $("#users tbody");
  if (pageUsers.length === 0) {
    tbody.replaceChildren(
      el(
        "tr",
        {},
        el(
          "td",
          { colspan: "6", className: "table__empty" },
          "Không tìm thấy người dùng phù hợp. Hãy thử từ khóa hoặc vai trò khác.",
        ),
      ),
    );
  } else {
    tbody.replaceChildren(
      ...pageUsers.map((user, i) => userRow(user, start + i, counts)),
    );
  }

  $("#users caption").textContent =
    `Danh sách người dùng mẫu, trang ${state.page} trên ${pages}`;
  renderPagination(users.length, pages, start, pageUsers.length);
}

function renderPagination(total, pages, start, shown) {
  $(".pagination__info").textContent = total
    ? `Hiển thị ${start + 1} đến ${start + shown} trên ${total} người dùng`
    : "Không có người dùng nào";

  const goTo = (page) => {
    state.page = page;
    renderUsers();
  };
  const button = (label, page, props = {}) =>
    el(
      "li",
      {},
      el(
        "button",
        {
          className: "pagination__link",
          type: "button",
          onClick: () => goTo(page),
          ...props,
        },
        label,
      ),
    );

  const items = [
    button("←", state.page - 1, {
      "aria-label": "Trang trước",
      disabled: state.page === 1,
    }),
  ];
  for (let page = 1; page <= pages; page += 1) {
    items.push(
      button(String(page), page, {
        "aria-label": `Trang ${page}`,
        "aria-current": page === state.page ? "page" : null,
      }),
    );
  }
  items.push(
    button("→", state.page + 1, {
      "aria-label": "Trang sau",
      disabled: state.page === pages,
    }),
  );
  $(".pagination__list").replaceChildren(...items);
}

/* ---------------------------------------------------------
   4. Bảng tất cả board (FR-22)
   --------------------------------------------------------- */

function renderBoards() {
  const users = new Map(storage.getAll("users").map((u) => [u.id, u]));
  const tasks = storage.getAll("tasks");
  const done = doneColumnIds();
  const boards = storage
    .getAll("boards")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const tbody = $("#all-boards tbody");
  if (boards.length === 0) {
    tbody.replaceChildren(
      el(
        "tr",
        {},
        el(
          "td",
          { colspan: "5", className: "table__empty" },
          "Chưa có board nào trong hệ thống.",
        ),
      ),
    );
    return;
  }

  tbody.replaceChildren(
    ...boards.map((board) => {
      const boardTasks = tasks.filter((t) => t.boardId === board.id);
      const doneCount = boardTasks.filter((t) => done.has(t.columnId)).length;
      const percent = boardTasks.length
        ? Math.round((doneCount / boardTasks.length) * 100)
        : 0;
      const owner = users.get(board.ownerId);
      const bar = el("div", { className: "progress__bar" });
      bar.style.width = `${percent}%`;

      return el(
        "tr",
        {},
        el(
          "td",
          {},
          el(
            "a",
            {
              className: "table__link",
              href: `board.html?id=${encodeURIComponent(board.id)}`,
            },
            board.title,
          ),
        ),
        el("td", {}, owner ? shortName(owner.name) : "Không rõ"),
        el("td", {}, String(boardTasks.length)),
        el(
          "td",
          {},
          el(
            "div",
            { className: "progress-cell" },
            el(
              "div",
              {
                className: "progress",
                role: "img",
                "aria-label": `Hoàn thành ${percent}%`,
              },
              bar,
            ),
            el("span", {}, `${percent}%`),
          ),
        ),
        el("td", {}, formatDate(board.updatedAt)),
      );
    }),
  );
}

function renderAll() {
  renderStats();
  renderUsers();
  renderBoards();
}

/* ---------------------------------------------------------
   5. Modal thêm, sửa người dùng  (div#user-form)
   --------------------------------------------------------- */

const form = $("#user-form form");
const fields = {
  name: $("#user-name"),
  email: $("#user-email"),
  role: $("#user-role-select"),
  status: $("#user-status"),
};
let returnFocus = null; // phần tử nhận lại focus khi đóng modal

function openModal(id) {
  returnFocus = document.activeElement;
  location.hash = id;
}

function closeModal() {
  location.hash = "#";
  returnFocus?.focus();
}

function openUserForm(userId = null) {
  state.editingId = userId;
  form.reset();
  Object.values(fields).forEach((field) => field.setCustomValidity(""));

  const user = userId ? storage.getById("users", userId) : null;
  $("#user-form-title").textContent = user
    ? "Sửa người dùng"
    : "Thêm người dùng";
  if (user) {
    fields.name.value = user.name;
    fields.email.value = user.email;
    fields.role.value = user.role;
    fields.status.value = user.status;
  }
  openModal("#user-form");
  fields.name.focus();
}

// Kiểm tra thêm các quy tắc mà thuộc tính HTML không diễn đạt được
function validateUserForm() {
  Object.values(fields).forEach((field) => field.setCustomValidity(""));
  const email = fields.email.value.trim().toLowerCase();

  const duplicate = storage.query(
    "users",
    (u) => u.email.toLowerCase() === email && u.id !== state.editingId,
  );
  if (duplicate.length > 0) {
    fields.email.setCustomValidity(
      "Email này đã được dùng cho người dùng khác.",
    );
  }

  const current = state.editingId
    ? storage.getById("users", state.editingId)
    : null;
  const losesAdmin =
    fields.role.value !== "admin" || fields.status.value !== "active";
  if (current && isLastActiveAdmin(current) && losesAdmin) {
    fields.role.setCustomValidity(
      "Hệ thống cần ít nhất một Admin đang hoạt động.",
    );
  }
  return form.reportValidity();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateUserForm()) return;

  const data = {
    name: fields.name.value.trim().replace(/\s+/g, " "),
    email: fields.email.value.trim().toLowerCase(),
    role: fields.role.value,
    status: fields.status.value,
  };

  try {
    if (state.editingId) {
      storage.update("users", state.editingId, data);
      toast(`Đã cập nhật ${data.name}.`, { type: "success" });
    } else {
      storage.insert("users", { ...data, password: DEFAULT_PASSWORD });
      state.page = 1;
      state.sort = "newest";
      $("#user-sort").value = "newest";
      toast(`Đã thêm ${data.name}. Mật khẩu mặc định: ${DEFAULT_PASSWORD}`, {
        type: "success",
        duration: 5000,
      });
    }
    renderAll();
    closeModal();
  } catch (error) {
    toast(error.message, { type: "danger" });
  }
});

// Xóa lỗi tùy chỉnh ngay khi người dùng sửa ô nhập
Object.values(fields).forEach((field) =>
  field.addEventListener("input", () => field.setCustomValidity("")),
);

// Nút "+ Thêm người dùng" là link #user-form: chặn lại để làm trống form
$('#users .section-header a[href="#user-form"]').addEventListener(
  "click",
  (event) => {
    event.preventDefault();
    openUserForm(null);
  },
);

/* ---------------------------------------------------------
   6. Modal xác nhận xóa  (div#delete-user)
   --------------------------------------------------------- */

function openDeleteDialog(userId) {
  const user = storage.getById("users", userId);
  if (!user) return;
  state.deletingId = userId;

  const owned = storage.query("boards", (b) => b.ownerId === userId).length;
  $("#delete-user-title").textContent = `Xóa ${user.name}?`;
  $("#delete-user-desc").textContent = owned
    ? `${owned} board của người dùng này và toàn bộ task bên trong cũng bị xóa. Thao tác này không hoàn tác được.`
    : "Người dùng chưa sở hữu board nào. Thao tác này không hoàn tác được.";
  openModal("#delete-user");
  $("#delete-user .btn--danger-solid").focus();
}

$("#delete-user .btn--danger-solid").addEventListener("click", (event) => {
  event.preventDefault();
  const user = storage.getById("users", state.deletingId);
  if (user) {
    storage.remove("users", user.id);
    toast(`Đã xóa ${user.name}.`, { type: "success" });
  }
  state.deletingId = null;
  renderAll();
  closeModal();
});

/* ---------------------------------------------------------
   7. Tab, phím Esc và khởi động trang
   --------------------------------------------------------- */

// Thanh tìm kiếm: lọc ngay khi gõ, Enter không gửi form
$("#users .toolbar").addEventListener("submit", (event) =>
  event.preventDefault(),
);
$("#user-search").addEventListener("input", (event) => {
  state.search = event.target.value;
  state.page = 1;
  renderUsers();
});
$("#user-role").addEventListener("change", (event) => {
  state.role = event.target.value;
  state.page = 1;
  renderUsers();
});
$("#user-sort").addEventListener("change", (event) => {
  state.sort = event.target.value;
  state.page = 1;
  renderUsers();
});

// Tab: CSS đổi mục hiển thị bằng :target, JavaScript chỉ đổi aria-current
// để trình đọc màn hình biết tab nào đang chọn
function syncTabs() {
  const showBoards = location.hash === "#all-boards";
  document.querySelectorAll(".tabs__link").forEach((link) => {
    const selected =
      link.getAttribute("href") === (showBoards ? "#all-boards" : "#users");
    if (selected) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("hashchange", syncTabs);
syncTabs();

// Esc đóng modal đang mở (modal :target không tự làm được việc này)
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.querySelector(".modal:target")) {
    closeModal();
  }
});

// Vùng hiển thị trạng thái đang tải, lỗi: khung bảng người dùng.
// Giữ lại bảng để gắn lại sau khi dữ liệu sẵn sàng.
const usersWrap = $("#users .table-wrap");
const usersTable = usersWrap.querySelector("table");
loadPage(usersWrap, () => {
  usersWrap.replaceChildren(usersTable);
  renderAll();
});
