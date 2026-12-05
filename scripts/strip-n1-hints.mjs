// Strip gợi ý nghĩa trong ngoặc khỏi stem câu dễ N1 (đề thật không cho nghĩa).
// Giữ nguyên explanation_vi (nghĩa nằm ở phần giải thích mới đúng).
// Dùng: node scripts/strip-n1-hints.mjs [--apply]
import fs from "node:fs";

const F = "data/seed-n1-jmdict.json";
const APPLY = process.argv.includes("--apply");
const arr = JSON.parse(fs.readFileSync(F, "utf8"));

function stripHint(stem) {
  // Nghĩa nằm ở cụm ngoặc CUỐI (chịu được ngoặc lồng nhau trong nghĩa).
  const s = String(stem || "");
  const open = s.indexOf(" (");
  if (open < 0 || !/\)\s*$/.test(s)) return null;
  let depth = 0;
  for (let i = open + 1; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") { depth--; if (depth === 0 && i === s.length - 1) return s.slice(0, open).trim(); }
  }
  return null;
}

let stripped = 0;
const strippedOf = new Map();
for (const q of arr) {
  const base = stripHint(q.stem);
  if (base !== null) {
    q.stem = base;
    stripped++;
  }
  if (!strippedOf.has(q.stem)) strippedOf.set(q.stem, []);
  strippedOf.get(q.stem).push(q);
}
// Stem trùng sau strip = đồng âm khác chữ (vd 興亡/工房 đều こうぼう):
// giữ nguyên nghĩa để phân biệt (đây vẫn là kỹ năng N1: 同音異義語).
const orig = new Map(JSON.parse(fs.readFileSync(F, "utf8")).map((q) => [q.id, q.stem]));
let kept = 0;
for (const [, qs] of strippedOf) {
  if (qs.length > 1) for (const q of qs) { q.stem = orig.get(q.id); kept++; }
}
// Không còn stem nào kết thúc bằng (...) mà base của nó là duy nhất — fail loudly nếu sai
const left = arr.filter((q) => {
  const base = stripHint(q.stem);
  return base !== null && (strippedOf.get(base) || []).length <= 1;
});
if (left.length > 0) {
  console.error(`con ${left.length} stem chua strip, vd: ${left[0].stem}`);
  process.exit(1);
}
// Trùng stem sau khi strip?
const stems = arr.map((q) => q.stem);
if (new Set(stems).size !== stems.length) {
  console.error("trung stem sau khi strip!");
  process.exit(1);
}
console.log(`strip ${stripped - kept}/${arr.length} stem, giu nghia phan biet ${kept} cau dong am, OK`);
if (APPLY) {
  fs.writeFileSync(F, JSON.stringify(arr, null, 1) + "\n");
  console.log(`da ghi ${F}`);
} else console.log("dry-run (them --apply de ghi that)");
