// Sinh câu hỏi từ bank JMdict (表記 2 chiều), kuromoji QA như gen-vocab.
// Dùng: node scripts/gen-bank-questions.mjs [gioi-han-moi-chieu]
// Ra: data/seed-n1-jmdict.json (chua nhap bank chinh — chay import-seed dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";
import { nearestReadings, nearMissHyoki } from "../lib/distractors.ts";
import { loadGlossMap, viOf, glossTag } from "./gloss.mjs";

const glossMap = loadGlossMap();

const kata2hira = (s) => String(s || "").replace(/[ァ-ン]/g, (c) =>
  String.fromCharCode(c.charCodeAt(0) - 0x60));

const N = Number(process.argv[2]) || 400;
const bank = JSON.parse(fs.readFileSync("data/bank-vocab.json", "utf8"));

const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

// Lọc: keb đầu chỉ gồm kanji/kana thường dùng, đọc verify 1-token khớp
const usable = [];
for (const w of bank) {
  const keb = w.kanji[0];
  if (!keb || /[々〆〇]/.test(keb)) continue;
  const toks = tokenizer.tokenize(keb);
  if (toks.length !== 1 || !toks[0].reading) continue;
  if (kata2hira(toks[0].reading) !== w.reading) continue;
  const g = viOf(glossMap, w.gloss_en);
  usable.push({ keb, reading: w.reading, meaning: g.text, vi: g.isVi });
}
console.log(`kha dung sau kuromoji: ${usable.length}/${bank.length}`);

// Bỏ từ đã có trong bank chính (đọc từ phase1 — file staging bị ghi đè mỗi mẻ)
const usedKeb = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"))) {
    const ex = q.explanation_vi || "";
    let m = /「([^」]+)」の読み方は？/.exec(q.stem || "") || /「([^」]+)」と読む/.exec(q.stem || "");
    if (m) { usedKeb.add(m[1]); continue; }
    m = /「([^」]+)」/.exec(ex); // cloze: ...「keb」... ở giữa câu
    if (m) { usedKeb.add(m[1]); continue; }
    m = /^([^＝=（(]+?)\s*[＝=]\s*/.exec(ex); // keb = reading
    if (m) usedKeb.add(m[1].trim());
  }
} catch { /* chưa có bank */ }
const fresh = usable.filter((w) => !usedKeb.has(w.keb));
console.log(`tu moi: ${fresh.length}/${usable.length}`);
const targetStems = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"))) {
    targetStems.add(q.stem);
    // phase1 đã strip nghĩa → chuẩn hoá để so sánh được với stem mới (còn nghĩa)
    targetStems.add(String(q.stem).replace(/\s*\([^()]*\)\s*$/, "").trim());
  }
} catch { /* chưa có bank */ }
const pool = fresh.filter((w) =>
  !targetStems.has(`「${w.keb}」の読み方は？ (${w.meaning})`) &&
  !targetStems.has(`「${w.reading}」と読む漢字はどれ？ (${w.meaning})`));
console.log(`pool sau loai stem trung bank: ${pool.length}`);

const readings = usable.map((w) => w.reading);
const padRandom = (got, pool, n) => {
  const have = new Set(got);
  const more = [...pool].sort(() => Math.random() - 0.5);
  for (const x of more) { if (have.size >= n) break; have.add(x); }
  return [...have];
};

const out = [];
const mkReading = pool.slice(0, N).map((w, i) => {
  // Nhiễu gần âm cùng độ dài kana trước (khó loại trừ bằng mắt), thiếu mới bù random
  const near = nearestReadings(w.reading, readings, 5);
  const sameLen = near.filter((r) => r.length === w.reading.length);
  const d = padRandom([...sameLen, ...near], readings, 3).slice(0, 3);
  const choices = [...d, w.reading].sort(() => Math.random() - 0.5);
  return {
    id: `jd-r${i + 1}`, level: "N1", section: "vocab", qtype: "choice",
    stem: `「${w.keb}」の読み方は？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.reading),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning})`,
    tags: ["kanji-reading", "bank:jmdict", glossTag(w.vi)],
  };
});
const mkHyouki = [...pool].sort(() => Math.random() - 0.5).slice(0, N).map((w, i) => {
  const d = padRandom(nearMissHyoki(w.keb, w.reading, usable, 5), usable.map((x) => x.keb), 3);
  const choices = [...d.slice(0, 3), w.keb].sort(() => Math.random() - 0.5);
  return {
    id: `jd-h${i + 1}`, level: "N1", section: "vocab", qtype: "choice",
    stem: `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning})`,
    tags: ["hyoki", "bank:jmdict", glossTag(w.vi)],
  };
});
out.push(...mkReading, ...mkHyouki);
fs.writeFileSync("data/seed-n1-jmdict.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau → data/seed-n1-jmdict.json`);
