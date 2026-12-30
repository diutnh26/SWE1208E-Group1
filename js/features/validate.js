import { normalize } from "../core/utils.js";

export function normalizeEmail(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function validateEmail(value) {
  const email = normalizeEmail(value);

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? ""
    : "Vui lòng nhập địa chỉ email hợp lệ.";
}

export function validateName(value) {
  const name = String(value ?? "").trim();

  if (name.length < 2) return "Họ tên phải có ít nhất 2 ký tự.";
  if (name.length > 60) return "Họ tên không được vượt quá 60 ký tự.";

  return "";
}

export function validatePassword(value) {
  const password = String(value ?? "");

  if (password.length < 8) return "Mật khẩu phải có ít nhất 8 ký tự.";

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Mật khẩu phải có cả chữ và số.";
  }

  return "";
}export function validatePassword(value) {
  const password = String(value ?? "");

  if (password.length < 8) return "Mật khẩu phải có ít nhất 8 ký tự.";

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Mật khẩu phải có cả chữ và số.";
  }

  return "";
}

export function validateConfirmPassword(password, confirmation) {
  return String(password ?? "") === String(confirmation ?? "")
    ? ""
    : "Mật khẩu xác nhận không khớp.";
}

export function validateRegistration({ name, email, password, confirm }) {
  const errors = [];

  const checks = [
    ["name", validateName(name)],
    ["email", validateEmail(email)],
    ["password", validatePassword(password)],
    ["confirm", validateConfirmPassword(password, confirm)],
  ];

  for (const [field, message] of checks) {
    if (message) errors.push({ field, message });
  }

  return errors;
}

export function validateLogin({ email, password }) {
  const errors = [];

  const emailError = validateEmail(email);

  if (emailError) errors.push({ field: "email", message: emailError });

  if (!String(password ?? "")) {
    errors.push({
      field: "password",
      message: "Vui lòng nhập mật khẩu.",
    });
  }

  return errors;
}

export function matchesText(value, keyword) {
  const query = normalize(keyword);

  return !query || normalize(String(value ?? "")).includes(query);
}