// Audit lõi nghe khó N1 (Task 2): bỏ dialogue keeper <200 chữ
// (li-d/li-e toàn bộ + li-g4,g6,g7,g8 + li-h6,h7 — ngắn, đáp án lộ),
// gắn trap:/diff: cho keeper còn lại.
// Dùng: node scripts/audit-n1-listening.mjs
import fs from "node:fs";

const FILE = "data/seed-n1-listening.json";
const arr = JSON.parse(fs.readFileSync(FILE, "utf8"));

// Kết quả audit tay (xem transcript từng câu):
// - li-d*: 107-129 chữ, hỏi lại nguyên văn → bỏ hết.
// - li-e*: 107-164 chữ, kết luận nằm 1 câu → bỏ hết.
// - li-g/li-h <200 chữ (g4,g6,g7,g8,h6,h7): bẫy non hoặc quá ngắn → bỏ.
// - li-g1,2,3,5 + li-h1,2,3,4,5,8: giữ (đổi ý / số liệu nhiễu / paraphrase).
const DROP = new Set([
  ...Array.from({ length: 10 }, (_, i) => `li-d${i + 1}`),
  ...Array.from({ length: 12 }, (_, i) => `li-e${i + 1}`),
  "li-g4", "li-g6", "li-g7", "li-g8", "li-h6", "li-h7",
]);

const TAGS = {
  "li-g1": ["trap:change-of-mind", "diff:medium"],
  "li-g2": ["trap:change-of-mind", "diff:medium"],
  "li-g3": ["trap:change-of-mind", "diff:medium"],
  "li-g5": ["trap:verbatim", "diff:medium"],
  "li-h1": ["trap:change-of-mind", "diff:hard"],
  "li-h2": ["trap:numbers", "diff:hard"],
  "li-h3": ["trap:numbers", "diff:hard"],
  "li-h4": ["trap:change-of-mind", "diff:hard"],
  "li-h5": ["trap:verbatim", "diff:hard"],
  "li-h8": ["trap:verbatim", "diff:hard"],
};

const out = [];
for (const q of arr) {
  if (DROP.has(q.id)) continue;
  if (TAGS[q.id]) q.tags = [...new Set([...q.tags, ...TAGS[q.id]])];
  out.push(q);
}
fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + "\n");
const kept = out.filter((q) => q.mondai === "課題理解" || q.mondai === "ポイント理解");
console.log(`kept ${out.length}, dialogue keepers: ${kept.length}`);
