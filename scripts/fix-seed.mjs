// Gộp seed-extra, xóa trùng lặp, xáo vị trí đáp án (deterministic), validate rồi ghi đè seed chính.
import fs from "node:fs";
import { validateQuestion } from "../lib/questions.js";

let seed = JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"));
const extra = JSON.parse(fs.readFileSync("data/seed-extra.json", "utf8"));

const seen = new Set(), out = [];
for (const q of [...seed, ...extra]) {
  if (seen.has(q.stem)) continue;
  seen.add(q.stem); out.push(q);
}
// Xáo choices bằng crypto.randomInt (Fisher-Yates chuẩn, kiểm chứng phân phối đều)
import { randomInt } from "node:crypto";
for (const q of out) {
  const correct = q.choices[q.answer];
  const arr = [...q.choices];
  for (let i = arr.length - 1; i > 0; i--) { const j = randomInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  q.choices = arr; q.answer = arr.indexOf(correct);
}
for (const q of out) validateQuestion(q);
const pos = out.map((q) => q.answer);
console.log("total:", out.length,
  "vocab:", out.filter((q) => q.section === "vocab").length,
  "grammar:", out.filter((q) => q.section === "grammar").length,
  "answerPos:", [0, 1, 2, 3].map((p) => pos.filter((a) => a === p).length).join("/"));
fs.writeFileSync("data/seed-n2-phase1.json", JSON.stringify(out, null, 1) + "\n");
console.log("wrote seed-n2-phase1.json");
