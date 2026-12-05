import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(_scrypt);

export function normalizeNickname(s) {
  return String(s ?? "").trim().normalize("NFC").toLowerCase();
}

const NICK_RE = /^[\p{L}\p{N} _-]{2,20}$/u;

export function validateNickname(s) {
  const t = String(s ?? "").trim().normalize("NFC");
  if (!NICK_RE.test(t)) {
    return { ok: false, error_vi: "Tên 2–20 ký tự, chỉ gồm chữ, số, cách, gạch dưới, gạch ngang." };
  }
  return { ok: true, value: t };
}

export function validatePassword(s) {
  const t = String(s ?? "");
  if (t.length < 4 || t.length > 72) {
    return { ok: false, error_vi: "Mật khẩu 4–72 ký tự." };
  }
  return { ok: true, value: t };
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const dk = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${dk.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const dk = await scrypt(password, parts[1], 64);
  const a = Buffer.from(dk.toString("hex")), b = Buffer.from(parts[2]);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function rankEntries(rows) {
  const best = new Map();
  for (const r of rows) {
    const cur = best.get(r.user);
    if (!cur || r.score > cur.score ||
      (r.score === cur.score && (r.duration_sec < cur.duration_sec ||
        (r.duration_sec === cur.duration_sec && r.created_at < cur.created_at)))) {
      best.set(r.user, r);
    }
  }
  return [...best.values()].sort((a, b) =>
    b.score - a.score ||
    a.duration_sec - b.duration_sec ||
    (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
