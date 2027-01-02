/* =========================================================
   auth.js: đăng nhập, đăng ký, đăng xuất và phân quyền (mô phỏng), STT 21
   Nạp trên cả 8 trang.

   Các chỗ được sửa ngày 02/01 có ghi [SỬA số] kèm lý do.
   ========================================================= */

import * as storage from "../core/storage.js";
// [SỬA 1] Dùng toastNextPage có sẵn trong ui.js thay cho saveToast và
// showPendingToast tự viết: hai cách làm cùng một việc nên chỉ giữ một.
import { el, toastNextPage } from "../core/ui.js";
// [SỬA 2] Dùng hàm chung để tên và chữ viết tắt giống các trang khác.
import { initials, shortName } from "../core/utils.js";
import {
  normalizeEmail,
  validateLogin,
  validateRegistration,
} from "./validate.js";

const $ = (selector) => document.querySelector(selector);

const PAGE = (location.pathname.split("/").pop() || "index.html").replace(
  /\.html$/i,
  "",
);

function destinationFor(user) {
  return user?.role === "admin" ? "admin.html" : "boards.html";
}

function showFieldError(input, message) {
  if (!input) return;

  input.setCustomValidity(message || "");

  input.setAttribute("aria-invalid", message ? "true" : "false");

  if (message) {
    input.title = message;
  } else {
    input.removeAttribute("title");
  }
}

function showAlert(form, message) {
  const alert = form.querySelector('[role="alert"]');

  if (!alert) return;

  alert.textContent = message;
  alert.hidden = !message;
}

function updateHeader(user) {
  const chip = $(".user-chip");

  if (!chip || !user) return;

  const avatar = chip.querySelector(".avatar");
  const name = chip.querySelector("span:last-child");

  // [SỬA 2] Header hiện tên ngắn "Diệu Tình"; họ tên đầy đủ nằm ở title,
  // để tên dài không đẩy các nút khác ra khỏi header.
  if (avatar) avatar.textContent = initials(user.name);
  if (name) name.textContent = shortName(user.name);
  chip.title = user.name;

  if (user.role === "admin") addAdminLinks();
}

// Admin xem được mọi trang của Member, nên menu cần có đường quay lại trang
// Quản trị. admin.html đã có sẵn link này nên không thêm lần nữa.
function addAdminLinks() {
  if (document.querySelector('a[href="admin.html"]')) return;

  const link = (className) =>
    el("a", { className, href: "admin.html" }, "Quản trị");

  $(".main-nav")?.append(link("main-nav__link"));
  $(".mobile-menu__divider")?.before(link("mobile-menu__link"));
}

function bindLogout() {
  document.querySelectorAll(".btn--logout, [data-logout]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();

      storage.clearSession();

      // [SỬA 1]
      toastNextPage("Đã đăng xuất.", { type: "success" });

      location.href = "index.html";
    });
  });
}

// [SỬA 3] Ẩn trang trước khi chuyển đi, để nội dung không được phép xem
// (ví dụ bảng người dùng của admin) không kịp hiện ra.
function redirect(url) {
  document.body.hidden = true;
  location.replace(url);
}

function guardPage(user) {
  // [SỬA 4] PAGE ở đầu file đã bỏ đuôi ".html", nên phải so với "login",
  // không phải "login.html". So sai thì trang đăng nhập bị coi là trang cần
  // đăng nhập, tự chuyển về chính nó và tải lại mãi.
  const isAuthPage = PAGE === "login" || PAGE === "register";

  const isGuestPage = PAGE === "index";

  if (isAuthPage && user) {
    redirect(destinationFor(user));
    return false;
  }

  if (!isAuthPage && !isGuestPage && !user) {
    redirect("login.html");
    return false;
  }

  if (PAGE === "admin" && user?.role !== "admin") {
    redirect("boards.html");
    return false;
  }

  return true;
}

function bindLogin() {
  const form = $(".auth-card");

  if (!form || PAGE !== "login") return; // [SỬA 4]

  const emailInput = $("#login-email");

  const passwordInput = $("#login-password");

  // [SỬA 5] Dấu ")" bị đóng sớm: addEventListener("submit"), (event) => {...}
  // Khi đó hàm xử lý không được truyền vào addEventListener.
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    showAlert(form, "");

    const values = {
      email: emailInput.value,
      password: passwordInput.value,
    };

    const errors = validateLogin(values);

    if (errors.length) {
      const first = errors[0];

      const input = first.field === "email" ? emailInput : passwordInput;

      showFieldError(input, first.message);

      input.reportValidity();
      input.focus();

      return;
    }

    // [SỬA 6] Ở đây từng có hai dấu "}" đóng hàm quá sớm, làm phần kiểm tra
    // mật khẩu bên dưới nằm ngoài hàm và gây lỗi "Illegal return statement".
    const email = normalizeEmail(values.email);

    const user = storage.query(
      "users",
      (item) => normalizeEmail(item.email) === email,
    )[0];

    if (!user || user.password !== values.password) {
      showAlert(form, "Email hoặc mật khẩu không đúng.");

      passwordInput.value = "";
      passwordInput.focus();

      return;
    }

    if (user.status !== "active") {
      showAlert(
        form,
        "Tài khoản của bạn đang bị khóa. Vui lòng liên hệ quản trị viên.",
      );

      return;
    }

    storage.setSession(user);

    // [SỬA 1]
    toastNextPage(`Xin chào ${shortName(user.name)}!`, { type: "success" });
    location.href = destinationFor(user);
  }); // [SỬA 6] hết hàm xử lý submit

  [emailInput, passwordInput].forEach((input) => {
    input.addEventListener("input", () => {
      showFieldError(input, "");
    });
  });
} // [SỬA 6] hết bindLogin

function bindRegister() {
  const form = $(".auth-card");

  if (!form || PAGE !== "register") return; // [SỬA 4]

  const nameInput = $("#reg-name");
  const emailInput = $("#reg-email");
  const passwordInput = $("#reg-password");
  const confirmInput = $("#reg-confirm");
  const emailError = $("#reg-email-error");

  // [SỬA 7] Các lệnh addEventListener("input") được đưa ra ngoài hàm submit.
  // Đặt bên trong thì mỗi lần bấm Đăng ký lại gắn thêm một lượt, và khi trình
  // duyệt đang chặn submit vì còn lỗi cũ thì chúng không bao giờ được gắn.
  [nameInput, emailInput, passwordInput, confirmInput].forEach((input) => {
    input.addEventListener("input", () => showFieldError(input, ""));
  });
  // Sửa ô Mật khẩu thì xóa luôn lỗi "không khớp" ở ô Xác nhận
  passwordInput.addEventListener("input", () => {
    showFieldError(confirmInput, "");
  });
  emailInput.addEventListener("input", () => {
    emailError.hidden = true;
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const values = {
      name: nameInput.value,
      email: emailInput.value,
      password: passwordInput.value,
      confirm: confirmInput.value,
    };

    const errors = validateRegistration(values);

    const duplicate =
      storage.query(
        "users",
        (user) => normalizeEmail(user.email) === normalizeEmail(values.email),
      ).length > 0;

    // [SỬA 8] Hiện dòng lỗi có sẵn dưới ô email trong register.html
    emailError.hidden = !duplicate;
    if (duplicate) {
      errors.push({
        field: "email",
        message: "Email này đã được sử dụng.",
      });
    }

    [nameInput, emailInput, passwordInput, confirmInput].forEach((input) => {
      showFieldError(input, "");
    });

    if (errors.length) {
      const first = errors[0];

      const input = {
        name: nameInput,
        email: emailInput,
        password: passwordInput,
        confirm: confirmInput,
      }[first.field];

      showFieldError(input, first.message);

      input.reportValidity();
      input.focus();

      return;
    }

    const user = storage.insert("users", {
      name: values.name.trim(),

      email: normalizeEmail(values.email),

      password: values.password,

      role: "member",

      status: "active",
    });

    storage.setSession(user);

    // [SỬA 1]
    toastNextPage("Tạo tài khoản thành công!", { type: "success" });
    location.href = "boards.html";
  });
}

async function start() {
  try {
    await storage.init();

    const session = storage.getSession();

    const user = session ? storage.getById("users", session.userId) : null;

    if (
      session &&
      (!user || user.status !== "active" || user.role !== session.role)
    ) {
      storage.clearSession();
    }

    const activeUser =
      session && user?.status === "active" && user.role === session.role
        ? user
        : null;

    if (!guardPage(activeUser)) return;

    if (activeUser) {
      updateHeader(activeUser);
    }

    bindLogout();

    bindLogin();

    bindRegister();
  } catch (error) {
    const form = $(".auth-card");

    if (form) {
      showAlert(
        form,
        error.message || "Không thể tải dữ liệu. Vui lòng thử lại.",
      );
    } else {
      console.error(error);
    }
  }
}

// [SỬA 1] Bỏ hai dòng sau start(): start() đã gọi storage.init(),
// còn thông báo chờ thì ui.js tự hiện.
start();
