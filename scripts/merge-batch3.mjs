// Gộp mẻ batch-3: giữ câu cũ nguyên vẹn (từ git HEAD), chỉ thêm câu mới,
// rồi nhập câu mới vào phase1 (bank chính server đang đọc).
import fs from "node:fs";
import { execSync } from "node:child_process";

const head = (f) => JSON.parse(execSync(`git show HEAD:${f}`).toString());
const cur = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const { validateQuestion } = await import("../lib/questions.ts");

const phase1 = JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"));
const phaseIds = new Set(phase1.map((q) => q.id));
const added = [];
const pushNew = (q) => {
  if (phaseIds.has(q.id)) throw new Error("dup id phase1: " + q.id);
  phaseIds.add(q.id);
  validateQuestion(q);
  phase1.push(q);
  added.push(q.id);
};

// 1. paraphrase: GROUPS nối đuôi → fresh[oldLen..] là câu mới
{
  const f = "data/seed-n1-paraphrase.json";
  const o = head(f), n = cur(f);
  const fresh = n.slice(o.length);
  if (fresh.length === 0) throw new Error("paraphrase: no new");
  fs.writeFileSync(f, JSON.stringify([...o, ...fresh], null, 1) + "\n");
  fresh.forEach(pushNew);
  console.log(`paraphrase: +${fresh.length}`);
}
// 2. usage: key = stem (từ hỏi) + câu đúng — cùng từ khác câu là câu hỏi khác,
// nhưng stem đã gộp từ → key stem là đủ và không nuốt câu hợp lệ.
{
  const f = "data/seed-n1-usage.json";
  const o = head(f), n = cur(f);
  const seen = new Set(o.map((q) => q.stem));
  const fresh = n.filter((q) => !seen.has(q.stem));
  fresh.forEach((q, i) => { q.id = `us-${o.length + i + 1}`; });
  fs.writeFileSync(f, JSON.stringify([...o, ...fresh], null, 1) + "\n");
  fresh.forEach(pushNew);
  console.log(`usage: +${fresh.length}`);
}
// 3. discourse: key = stem
{
  const f = "data/seed-n1-discourse.json";
  const o = head(f), n = cur(f);
  const seen = new Set(o.map((q) => q.stem));
  const fresh = n.filter((q) => !seen.has(q.stem));
  fresh.forEach((q, i) => { q.id = `dc-${o.length + i + 1}`; });
  fs.writeFileSync(f, JSON.stringify([...o, ...fresh], null, 1) + "\n");
  fresh.forEach(pushNew);
  console.log(`discourse: +${fresh.length}`);
}
// 4. hard: chỉ lấy 文脈規定 mới (script đã trừ stem phase1), đánh lại id
{
  const n = cur("data/seed-n1-hard.json").filter((q) => q.mondai === "文脈規定");
  const base = phase1.filter((q) => q.mondai === "文脈規定" && /^hd-c\d+$/.test(q.id)).length;
  n.forEach((q, i) => { q.id = `hd-c${base + i + 1}`; });
  n.forEach(pushNew);
  console.log(`hard/cloze: +${n.length} (base hd-c=${base})`);
}
// 5. listening: gitHEAD(161) + li-t/li-h/li-e5+ từ bản fresh
{
  const f = "data/seed-n1-listening.json";
  const o = head(f), n = cur(f);
  const oIds = new Set(o.map((q) => q.id));
  const eMax = Math.max(...o.filter((q) => /^li-e\d+$/.test(q.id)).map((q) => Number(q.id.slice(4))));
  const fresh = n.filter((q) =>
    (q.id.startsWith("li-t") || q.id.startsWith("li-h") ||
      (/^li-e\d+$/.test(q.id) && Number(q.id.slice(4)) > eMax)) && !oIds.has(q.id));
  for (const q of fresh) validateQuestion(q);
  fs.writeFileSync(f, JSON.stringify([...o, ...fresh], null, 1) + "\n");
  const by = {};
  for (const q of fresh) by[q.mondai] = (by[q.mondai] || 0) + 1;
  console.log(`listening: +${fresh.length} ${JSON.stringify(by)}`);
}

fs.writeFileSync("data/seed-n1-phase1.json", JSON.stringify(phase1, null, 1) + "\n");
console.log(`phase1: ${phase1.length} (added ${added.length})`);
