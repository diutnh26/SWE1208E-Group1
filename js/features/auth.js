import * as storage from"../core/storage.js";
import{toast}from"../core/ui.js";
import{
    normalizeEmail,
    validateLogin,
    validateRegistration
}from"./validate.js";

const $=(selector)=>document.querySelector(selector);

const PAGE = (
  location.pathname.split("/").pop() || "index.html"
).replace(/\.html$/i, "");

function destinationFor(user){
    return user?.role=="admin"
    ?"admin.html"
    :"boards.html";
}

function showFieldError(input, message) {
  if (!input) return;

  input.setCustomValidity(message || "");

  input.setAttribute(
    "aria-invalid",
    message ? "true" : "false"
  );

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

  const words = user.name.trim().split(/\s+/);

  if (avatar) {
    avatar.textContent = words
      .slice(-2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
  }

  if (name) {
    name.textContent = user.name;
  }
}

function saveToast(message, type = "success") {
  sessionStorage.setItem(
    "app:pending-toast",
    JSON.stringify({ message, type })
  );
}

function showPendingToast() {
  const pending = sessionStorage.getItem("app:pending-toast");

  if (!pending) return;

  sessionStorage.removeItem("app:pending-toast");

  try {
    const data = JSON.parse(pending);

    toast(data.message, {
      type: data.type
    });
  } catch (error) {
    console.error(error);
  }
}

function bindLogout() {
  document
    .querySelectorAll(".btn--logout, [data-logout]")
    .forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();

        storage.clearSession();

        saveToast("Đã đăng xuất.", "success");

        location.href = "index.html";
      });
    });
}

function guardPage(user) {

  const isAuthPage =
    PAGE === "login.html" ||
    PAGE === "register.html";

  const isGuestPage = PAGE === "index";

  if (isAuthPage && user) {
    location.replace(destinationFor(user));
    return false;
  }

  if (!isAuthPage && !isGuestPage && !user) {
    location.replace("login.html");
    return false;
  }

  if (PAGE === "admin" && user?.role !== "admin") {
    location.replace("boards.html");
    return false;
  }

  return true;
}

function bindLogin() {

  const form = $(".auth-card");

  if (!form || PAGE !== "login.html") return;

  const emailInput = $("#login-email");

  const passwordInput = $("#login-password");

  form.addEventListener("submit"), (event) => {

    event.preventDefault();

    showAlert(form, "");

    const values = {
      email: emailInput.value,
      password: passwordInput.value
    };

    const errors = validateLogin(values);

    if (errors.length) {

      const first = errors[0];

      const input = first.field === "email"
        ? emailInput
        : passwordInput;

      showFieldError(input, first.message);

      input.reportValidity();
      input.focus();

      return;
    }
}
}

    const email = normalizeEmail(values.email);

    const user = storage.query(
      "users",
      (item) => normalizeEmail(item.email) === email
    )[0];

    if (!user || user.password !== values.password) {

      showAlert(
        form,
        "Email hoặc mật khẩu không đúng."
      );

      passwordInput.value = "";
      passwordInput.focus();

      return;
    }

    if (user.status !== "active") {

      showAlert(
        form,
        "Tài khoản của bạn đang bị khóa. Vui lòng liên hệ quản trị viên."
      );

      return;
    }

    storage.setSession(user);

   saveToast(`Xin chào ${user.name}!`, "success");
location.href = destinationFor(user);

  [emailInput, passwordInput].forEach((input) => {

    input.addEventListener("input", () => {
      showFieldError(input, "");
    });

  });

function bindRegister() {

  const form = $(".auth-card");

  if (!form || PAGE !== "register.html") return;

  const nameInput = $("#reg-name");
  const emailInput = $("#reg-email");
  const passwordInput = $("#reg-password");
  const confirmInput = $("#reg-confirm");

  form.addEventListener("submit", (event) => {

    event.preventDefault();

    const values = {
      name: nameInput.value,
      email: emailInput.value,
      password: passwordInput.value,
      confirm: confirmInput.value
    };
    
passwordInput.addEventListener("input", () => {
  showFieldError(passwordInput, "");
  showFieldError(confirmInput, "");
});

confirmInput.addEventListener("input", () => {
  showFieldError(confirmInput, "");
});

[nameInput, emailInput].forEach((input) => {
  input.addEventListener("input", () => {
    showFieldError(input, "");
  });
});

    const errors = validateRegistration(values);

    const duplicate = storage.query(
      "users",
      (user) =>
        normalizeEmail(user.email) ===
        normalizeEmail(values.email)
    ).length > 0;

    if (duplicate) {
      errors.push({
        field: "email",
        message: "Email này đã được sử dụng."
      });
    }

    [
      nameInput,
      emailInput,
      passwordInput,
      confirmInput
    ].forEach((input) => {
      showFieldError(input, "");
    });

    if (errors.length) {

      const first = errors[0];

      const input = {
        name: nameInput,
        email: emailInput,
        password: passwordInput,
        confirm: confirmInput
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

      status: "active"

    });

    storage.setSession(user);

    saveToast("Tạo tài khoản thành công!", "success");
location.href = "boards.html";

  });

  [
    nameInput,
    emailInput,
    passwordInput,
    confirmInput
  ].forEach((input) => {

    input.addEventListener("input", () => {
      showFieldError(input, "");
    });

  });
}

async function start() {

  try {

    await storage.init();

    const session = storage.getSession();

    const user = session
      ? storage.getById("users", session.userId)
      : null;

    if (
      session &&
      (
        !user ||
        user.status !== "active" ||
        user.role !== session.role
      )
    ) {

      storage.clearSession();

    }

    const activeUser =
      session &&
      user?.status === "active" &&
      user.role === session.role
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
        error.message ||
        "Không thể tải dữ liệu. Vui lòng thử lại."
      );

    } else {

      console.error(error);

    }

  }

}

start();
await storage.init();
showPendingToast();
