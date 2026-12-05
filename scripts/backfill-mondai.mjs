// Backfill mondai cho batch dễ (gen trước khi có chuẩn mondai N1):
// 「…」の読み方は？ → 漢字読み; 「…」と読む漢字はどれ？ → 表記.
// Áp cho staging + phase1 (giữ nguyên id, không cần import lại).
import fs from "node:fs";

const FILES = ["data/seed-n1-jmdict.json", "data/seed-n1-phase1.json"];
for (const f of FILES) {
  const arr = JSON.parse(fs.readFileSync(f, "utf8"));
  let n = 0;
  for (const q of arr) {
    if (q.mondai || q.section !== "vocab") continue;
    if (/の読み方は？/.test(q.stem)) { q.mondai = "漢字読み"; n++; }
    else if (/と読む漢字はどれ？/.test(q.stem)) { q.mondai = "表記"; n++; }
  }
  fs.writeFileSync(f, JSON.stringify(arr, null, 1) + "\n");
  console.log(`${f}: backfill ${n} mondai`);
}
