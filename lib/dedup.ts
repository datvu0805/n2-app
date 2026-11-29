// Chuẩn hoá stem để chống trùng câu sau paraphrase khoảng trắng/chữ hoa.
// Lưu ý: xoá HẾT khoảng trắng (kể cả giữa từ) vì trong câu tiếng Nhật
// khoảng trắng không mang nghĩa, copy từ nguồn khác nhau hay lệch space.
import { createHash } from "node:crypto";

export function normalizeStem(s: string): string {
  return String(s)
    .replace(/[A-Z]+/g, (m) => m.toLowerCase())
    .replace(/[\s　]+/g, "");
}

export function stemHash(s: string): string {
  return createHash("sha1").update(normalizeStem(s), "utf8").digest("hex");
}
