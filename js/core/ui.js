/* =========================================================
   ui.js: trạng thái giao diện dùng chung cho mọi trang có dữ liệu
   Đề bài yêu cầu xử lý trạng thái đang tải, lỗi và rỗng (loading,
   error, empty-state). Mọi feature module (board.js, admin.js...)
   gọi các hàm dưới đây để các trang hiển thị giống nhau.

   Định dạng: base.css phần 9 (.skeleton, .alert, .empty-state, .toast)

   Mọi chữ được gán bằng textContent, không dùng innerHTML,
   nên chữ người dùng nhập không thể chèn mã HTML vào trang (XSS).

   Cách dùng thường gặp, trong một feature module:

     import { loadPage, showEmpty, toast } from "../core/ui.js";
     import * as storage from "../core/storage.js";

     const list = document.querySelector(".board");
     loadPage(list, () => {
       const tasks = storage.query("tasks", (t) => t.boardId === "b1");
       if (tasks.length === 0) {
         showEmpty(list, { title: "Board chưa có task" });
         return;
       }
       renderTasks(list, tasks);
     });
   ========================================================= */

import { init } from "./storage.js";

/* ---------------------------------------------------------
   1. Hàm tạo phần tử
   --------------------------------------------------------- */

// el("p", { className: "x" }, "chữ", con1, con2): tạo phần tử, gán thuộc tính
// rồi thêm con. Con là chuỗi thì thành nút chữ (an toàn, không phải HTML)
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "className") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(
    ...children.filter((child) => child !== null && child !== undefined),
  );
  return node;
}

// Icon board mặc định của trạng thái rỗng (giống mẫu trong boards.html)
function boardIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const attrs = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };
  for (const [key, value] of Object.entries(attrs))
    svg.setAttribute(key, value);
  const rect = document.createElementNS(ns, "rect");
  for (const [key, value] of Object.entries({
    x: 3,
    y: 3,
    width: 18,
    height: 18,
    rx: 2,
  })) {
    rect.setAttribute(key, value);
  }
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M9 3v18M15 3v18");
  svg.append(rect, path);
  return svg;
}

// Icon ba chấm của nút tùy chọn trên cột và card board
export function dotsIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  for (const x of [5, 12, 19]) {
    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", 12);
    dot.setAttribute("r", 2);
    svg.append(dot);
  }
  return svg;
}

// Đọc ô nhập tên (board, cột): bỏ khoảng trắng thừa. Chỉ có khoảng trắng thì
// required không bắt được, nên xóa trắng ô để trình duyệt báo lỗi
export function readName(input) {
  const name = input.value.trim().replace(/\s+/g, " ");
  if (!name) {
    input.value = "";
    input.reportValidity();
  }
  return name;
}

/* ---------------------------------------------------------
   2. Ba trạng thái của một vùng dữ liệu
   Mỗi hàm thay toàn bộ nội dung của container bằng một khung .ui-state
   (giãn hết chiều ngang, kể cả trong hàng flex như .board)
   --------------------------------------------------------- */

function setState(container, ...children) {
  container.replaceChildren(el("div", { className: "ui-state" }, ...children));
}

/**
 * Đang tải: hàng skeleton nhấp nháy + một dòng chữ ẩn cho trình đọc màn hình.
 * aria-busy báo cho công nghệ hỗ trợ rằng vùng này đang cập nhật.
 */
export function showLoading(
  container,
  { rows = 3, label = "Đang tải dữ liệu..." } = {},
) {
  const skeletons = Array.from({ length: rows }, () =>
    el("div", { className: "skeleton" }),
  );
  container.setAttribute("aria-busy", "true");
  setState(
    container,
    el("p", { className: "visually-hidden", role: "status" }, label),
    el(
      "div",
      { className: "skeleton-row", "aria-hidden": "true" },
      ...skeletons,
    ),
  );
}

/**
 * Lỗi: thông báo đỏ, kèm nút "Thử lại" nếu có onRetry.
 * role="alert" để trình đọc màn hình đọc ngay khi lỗi xuất hiện.
 */
export function showError(container, message, onRetry) {
  container.removeAttribute("aria-busy");
  const retry = onRetry
    ? el(
        "button",
        { className: "btn btn--sm", type: "button", onClick: onRetry },
        "Thử lại",
      )
    : null;
  setState(
    container,
    el(
      "div",
      {
        className: `alert alert--danger${retry ? " alert--action" : ""}`,
        role: "alert",
      },
      el("span", {}, message),
      retry,
    ),
  );
  retry?.focus();
}

/**
 * Rỗng: khung nét đứt với tiêu đề, mô tả và một nút hành động (tùy chọn).
 * Nút là link khi có actionHref (ví dụ "#new-board" mở modal),
 * là button khi có onAction.
 */
export function showEmpty(
  container,
  { title, text, actionLabel, actionHref, onAction } = {},
) {
  container.removeAttribute("aria-busy");
  let action = null;
  if (actionLabel && actionHref) {
    action = el(
      "a",
      { className: "btn btn--primary", href: actionHref },
      actionLabel,
    );
  } else if (actionLabel && onAction) {
    action = el(
      "button",
      { className: "btn btn--primary", type: "button", onClick: onAction },
      actionLabel,
    );
  }
  setState(
    container,
    el(
      "div",
      { className: "empty-state" },
      boardIcon(),
      el(
        "p",
        { className: "empty-state__title" },
        el("strong", {}, title ?? "Chưa có dữ liệu"),
      ),
      text ? el("p", {}, text) : null,
      action,
    ),
  );
}

// Xóa trạng thái, để trang dựng nội dung thật vào container
export function clearState(container) {
  container.removeAttribute("aria-busy");
  container.replaceChildren();
}

/* ---------------------------------------------------------
   3. Toast: thông báo ngắn sau một thao tác ("Đã lưu task")
   --------------------------------------------------------- */

let region = null;

// Vùng chứa toast tạo một lần, aria-live để trình đọc màn hình đọc thông báo
function toastRegion() {
  if (!region || !region.isConnected) {
    region = el("div", {
      className: "toast-region",
      role: "status",
      "aria-live": "polite",
    });
    document.body.append(region);
  }
  return region;
}

// Chỉ giữ lại thông báo lỗi; thông báo thường nhường chỗ cho cái mới hoặc cho
// modal vừa mở, để không xếp chồng và che nội dung
function clearToasts() {
  document
    .querySelectorAll(".toast:not(.toast--danger)")
    .forEach((item) => item.remove());
}

/**
 * Hiện một thông báo ngắn rồi tự ẩn.
 * type: "info" (mặc định), "success", "danger"
 * action: { label, onClick } thêm một nút, ví dụ "Hoàn tác" sau khi xóa.
 * Toast có nút ở lại lâu hơn để kịp bấm.
 */
export function toast(
  message,
  { type = "info", action = null, duration = action ? 8000 : 3000 } = {},
) {
  const item = el(
    "div",
    { className: `toast${type === "info" ? "" : ` toast--${type}`}` },
    action ? el("span", {}, message) : message,
  );
  if (action) {
    item.classList.add("toast--action");
    item.append(
      el(
        "button",
        {
          className: "btn btn--sm",
          type: "button",
          onClick: () => {
            item.remove();
            action.onClick();
          },
        },
        action.label,
      ),
    );
  }
  clearToasts();
  toastRegion().append(item);
  setTimeout(() => item.remove(), duration);
  return item;
}

// Toast hiện ngay trước khi chuyển trang sẽ mất cùng trang cũ. Hàm này giữ
// thông báo trong sessionStorage để trang kế tiếp hiện, ví dụ:
//   toastNextPage("Đã đăng xuất.", { type: "success" });
//   location.href = "index.html";
const NEXT_TOAST_KEY = "nextup.toast";

export function toastNextPage(message, options = {}) {
  sessionStorage.setItem(NEXT_TOAST_KEY, JSON.stringify({ message, options }));
}

function showPendingToast() {
  const raw = sessionStorage.getItem(NEXT_TOAST_KEY);
  if (!raw) return;
  sessionStorage.removeItem(NEXT_TOAST_KEY);
  try {
    const { message, options } = JSON.parse(raw);
    toast(message, options);
  } catch {
    // Nội dung hỏng: bỏ qua, chỉ là một thông báo
  }
}

showPendingToast();

/* ---------------------------------------------------------
   4. Modal
   CSS mở modal bằng :target (base: .modal:target { display: flex }), nên
   mở, đóng modal là đổi location.hash. JavaScript làm thêm bốn việc:
   - Khóa phần trang phía sau bằng thuộc tính inert, để phím Tab chỉ đi
     trong modal
   - Đóng bằng phím Esc, nút Hủy, nút đóng và vùng nền mờ
   - Trả focus về nút đã mở modal
   - Giữ nguyên vị trí cuộn của trang khi hash thay đổi
   --------------------------------------------------------- */

let returnFocus = null;
let returnKey = null;

// Xem theo hash thay cho :target, vì khi trang vừa tải trình duyệt có thể
// chưa kịp áp dụng :target
function openedModal() {
  const target = document.getElementById(location.hash.slice(1));
  return target?.classList.contains("modal") ? target : null;
}

/**
 * Đưa focus về phần tử có data-focus-key cho trước. Trang vẽ lại danh sách
 * thì phần tử cũ bị thay, nhưng phần tử mới mang cùng khóa nên vẫn tìm được.
 */
export function focusByKey(key) {
  if (!key) return;
  document
    .querySelector(`[data-focus-key="${CSS.escape(key)}"]`)
    ?.focus({ preventScroll: true });
}

function setHash(hash) {
  const { scrollX, scrollY } = window;
  // replace: không thêm vào lịch sử, để nút Back không mở lại một modal cũ
  location.replace(hash);
  window.scrollTo(scrollX, scrollY);
  lockPage();
}

function lockPage() {
  const locked = openedModal() !== null;
  document
    .querySelectorAll("body > header, body > main, body > footer")
    .forEach((part) => (part.inert = locked));
}

export function openModal(id) {
  if (!openedModal()) {
    returnFocus = document.activeElement;
    returnKey = returnFocus?.dataset.focusKey ?? null;
    clearToasts();
  }
  setHash(id);
}

export function closeModal() {
  if (!openedModal()) return;
  setHash("#");
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  else focusByKey(returnKey);
  returnFocus = null;
}

window.addEventListener("hashchange", lockPage);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

// Nút Hủy, nút đóng và nền mờ đều là link href="#" trong modal
document.addEventListener("click", (event) => {
  if (event.defaultPrevented) return;
  if (!event.target.closest('.modal a[href="#"]')) return;
  event.preventDefault();
  closeModal();
});

/* ---------------------------------------------------------
   5. Nạp trang: gom đủ ba trạng thái vào một lời gọi
   --------------------------------------------------------- */

/**
 * Hiện đang tải, chờ storage.init(), rồi gọi render().
 * - Dữ liệu hỏng đã được khôi phục: báo bằng toast (NFR-06)
 * - init() hoặc render() lỗi: hiện lỗi kèm nút "Thử lại" gọi lại loadPage
 * render có thể là hàm async.
 */
export async function loadPage(container, render, options = {}) {
  showLoading(container, options);
  try {
    const { recovered } = await init();
    clearState(container);
    await render();
    if (recovered.length > 0) {
      toast("Một phần dữ liệu bị lỗi nên đã được khôi phục từ dữ liệu mẫu.", {
        type: "danger",
        duration: 5000,
      });
    }
  } catch (error) {
    console.error(error);
    const message =
      error.name === "StorageError"
        ? error.message
        : "Đã có lỗi khi hiển thị dữ liệu.";
    showError(container, message, () => loadPage(container, render, options));
  }
}

// Nút Back của trình duyệt có thể hiện lại nguyên trang cũ từ bộ nhớ (bfcache),
// với dữ liệu trước khi sửa ở trang khác. Tải lại để luôn đúng với localStorage
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
