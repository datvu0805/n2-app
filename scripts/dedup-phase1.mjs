// Xóa câu trùng stem trong bank (phát sinh khi lột gợi ý nghĩa: 2 câu cùng từ
// khác nghĩa cũ giờ chung stem). Giữ câu đầu tiên mỗi nhóm.
// Dùng: node scripts/dedup-phase1.mjs [--apply]
import fs from "node:fs";
const F = "data/seed-n2-phase1.json";
const APPLY = process.argv.includes("--apply");
const j = JSON.parse(fs.readFileSync(F, "utf8"));
const seen = new Set();
const kept = [];
let drop = 0;
const groups = {};
for (const q of j) {
  if (seen.has(q.stem)) {
    drop++;
    const k = q.stem.slice(0, 40);
    groups[k] = (groups[k] || 0) + 1;
    continue;
  }
  seen.add(q.stem);
  kept.push(q);
}
console.log(`trung stem: ${drop}/${j.length} → con ${kept.length}`);
Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 5)
  .forEach(([k, n]) => console.log(`  x${n}: ${k}…`));
if (APPLY) {
  fs.writeFileSync(F, JSON.stringify(kept, null, 1) + "\n");
  console.log(`da ghi ${F}`);
} else console.log("dry-run (them --apply de ghi that)");
