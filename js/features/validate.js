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