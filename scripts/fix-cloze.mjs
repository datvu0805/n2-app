// Xóa câu 文脈規定 bị khoét dở từ (blank nằm trong token, vd 期/期待).
// Dùng: node scripts/fix-cloze.mjs [--apply]
import fs from "node:fs";
import kuromoji from "kuromoji";
const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));
const F = "data/seed-n2-phase1.json";
const j = JSON.parse(fs.readFileSync(F, "utf8"));
const badIds = new Set();
for (const q of j) {
  if (q.mondai !== "文脈規定") continue;
  const m = /「([^」]+)」/.exec(q.explanation_vi || "");
  if (!m) { badIds.add(q.id); continue; }
  const keb = m[1];
  const lines = (q.stem || "").split("\n");
  const sentQ = lines[lines.length - 1].replace(/（.*）$/, "");
  const full = sentQ.replace("＿＿", keb);
  if (!tokenizer.tokenize(full).some((t) => t.surface_form === keb)) badIds.add(q.id);
}
console.log(`phat hien ${badIds.size} cau khoet do / ${j.length}`);
if (process.argv.includes("--apply")) {
  const kept = j.filter((q) => !badIds.has(q.id));
  fs.writeFileSync(F, JSON.stringify(kept, null, 1) + "\n");
  console.log(`da xoa → con ${kept.length} cau`);
} else console.log("dry-run (them --apply de xoa that)");
