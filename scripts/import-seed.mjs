// Nhập seed hàng loạt: validate + dedup + báo coverage theo cấu trúc N2.
// Dùng: node scripts/import-seed.mjs <file-nguon> [--apply --into <file-dich> --prefix <tien-to>]
import fs from "node:fs";
import { stemHash } from "../lib/dedup.ts";

const SECTIONS = ["vocab", "grammar", "reading", "listening"];
const NEED = { vocab: 40, grammar: 40, reading: 26, listening: 30 };

function problems(q, i) {
  const p = [];
  if (!q || typeof q !== "object") return ["not an object"];
  if (typeof q.id !== "string" || !q.id) p.push("thiếu id");
  if (q.level !== "N1") p.push("level phải là N1");
  if (!SECTIONS.includes(q.section)) p.push("section lạ: " + q.section);
  if (q.qtype !== "choice" && q.qtype !== "order") p.push("qtype lạ");
  if (typeof q.stem !== "string" || !q.stem.trim()) p.push("thiếu stem");
  if (!Array.isArray(q.choices) || q.choices.length !== 4 || q.choices.some((c) => typeof c !== "string" || !c.trim())) p.push("choices phải 4 chuỗi");
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) p.push("answer 0-3");
  if (typeof q.explanation_vi !== "string" || !q.explanation_vi.trim()) p.push("thiếu explanation_vi");
  if (!Array.isArray(q.tags)) p.push("tags phải mảng");
  if (q.section === "reading" && (typeof q.passage !== "string" || !q.passage.trim())) p.push("reading thiếu passage");
  if (q.section === "listening" && (typeof q.transcript !== "string" || !q.transcript.trim())) p.push("listening thiếu transcript");
  if (new Set(q.choices.map((c) => String(c).trim())).size < 4) p.push("choices trùng nhau");
  return p;
}

const src = process.argv[2];
if (!src) { console.error("Dùng: node scripts/import-seed.mjs <file> [--apply --into <file> --prefix <p>]"); process.exit(1); }
const arr = JSON.parse(fs.readFileSync(src, "utf8"));
if (!Array.isArray(arr)) { console.error("File nguồn phải là mảng JSON."); process.exit(1); }

const apply = process.argv.includes("--apply");
const intoIdx = process.argv.indexOf("--into");
const prefixIdx = process.argv.indexOf("--prefix");
const into = intoIdx >= 0 ? process.argv[intoIdx + 1] : null;
const prefix = prefixIdx >= 0 ? process.argv[prefixIdx + 1] : "x";

let target = [];
if (into) { try { target = JSON.parse(fs.readFileSync(into, "utf8")); } catch { target = []; } }
const haveIds = new Set(target.map((q) => q.id));
const haveStems = new Set(target.map((q) => q.stem));
// Dedup kép: trùng tuyệt đối (cũ) + trùng sau chuẩn hoá (paraphrase khoảng trắng/hoa-thường)
const haveHashes = new Set(target.map((q) => (typeof q.stem === "string" ? stemHash(q.stem) : null)));

const ok = [], bad = [];
const srcIds = new Set(), srcStems = new Set(), srcHashes = new Set();
arr.forEach((q, i) => {
  const p = problems(q, i);
  if (q && typeof q.id === "string") {
    if (srcIds.has(q.id)) p.push("trùng id trong chính file nguồn");
    else srcIds.add(q.id);
  }
  if (q && typeof q.stem === "string") {
    const h = stemHash(q.stem);
    if (srcStems.has(q.stem)) p.push("trùng stem trong chính file nguồn");
    else srcStems.add(q.stem);
    if (srcHashes.has(h)) p.push("trùng stem sau chuẩn hoá trong chính file nguồn");
    else srcHashes.add(h);
  }
  if (haveIds.has(q.id)) p.push("trùng id với đích (đổi id mới)");
  if (haveStems.has(q.stem)) p.push("trùng stem với đích");
  if (typeof q.stem === "string" && haveHashes.has(stemHash(q.stem)) && !haveStems.has(q.stem))
    p.push("trùng stem sau chuẩn hoá với đích");
  if (p.length) bad.push({ i, id: q && q.id, p });
  else { ok.push(q); haveIds.add(q.id); haveStems.add(q.stem); if (typeof q.stem === "string") haveHashes.add(stemHash(q.stem)); }
});

console.log(`Nguồn: ${src} (${arr.length} câu) → hợp lệ: ${ok.length}, lỗi: ${bad.length}`);
bad.slice(0, 20).forEach((b) => console.log(`  - [${b.i}] ${b.id}: ${b.p.join("; ")}`));
if (bad.length > 20) console.log(`  … và ${bad.length - 20} câu lỗi nữa`);

// Coverage sau khi nhập (so với cấu trúc đề N2)
const count = {};
[...target, ...ok].forEach((q) => { count[q.section] = (count[q.section] || 0) + 1; });
console.log("Coverage:", Object.entries(NEED).map(([k, need]) => `${k} ${count[k] || 0}/${need}`).join(" · "));

if (apply) {
  if (!into) { console.error("Thiếu --into <file-đích>."); process.exit(1); }
  // Đổi id có tiền tố để không bao giờ đụng hàng, giữ vết nguồn gốc
  const stamped = ok.map((q) => ({ ...q, id: `${prefix}-${q.id}`, tags: [...(q.tags || []), `import:${src.split(/[\\/]/).pop()}`] }));
  const dup = stamped.filter((q) => target.some((t) => t.id === q.id || t.stem === q.stem));
  if (dup.length) { console.error(`Vẫn đụng ${dup.length} câu sau khi đổi id — dừng để bạn xem.`); process.exit(1); }
  fs.writeFileSync(into, JSON.stringify([...target, ...stamped], null, 1) + "\n");
  console.log(`Đã nhập ${stamped.length} câu vào ${into}.`);
}
