// Câu KHÓ: 文脈規定 (điền từ vào câu thật Tanaka) + bẫy gần âm/đồng âm.
// Dùng: node scripts/gen-bank-hard.mjs [cloze] [hardMoiChieu]
// Ra: data/seed-n2-hard.json (chua nhap bank chinh — dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";
import { nearestReadings, homophones, blankWord } from "../lib/distractors.ts";

const N_CLOZE = Number(process.argv[2]) || 400;
const N_HARD = Number(process.argv[3]) || 200;
const vocab = JSON.parse(fs.readFileSync("data/bank-vocab.json", "utf8"));
const pairs = JSON.parse(fs.readFileSync("data/bank-pairs.json", "utf8"));

const kata2hira = (s) => String(s || "").replace(/[ァ-ン]/g, (c) =>
  String.fromCharCode(c.charCodeAt(0) - 0x60));
const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

// kuromoji-verify như gen-bank-questions
const usable = [];
for (const w of vocab) {
  const keb = w.kanji[0];
  if (!keb || /[々〆〇]/.test(keb)) continue;
  const toks = tokenizer.tokenize(keb);
  if (toks.length !== 1 || !toks[0].reading) continue;
  if (kata2hira(toks[0].reading) !== w.reading) continue;
  usable.push({ keb, reading: w.reading, meaning: w.gloss_en, band: w.band });
}
console.log(`usable: ${usable.length}/${vocab.length}`);

// Bỏ từ đã có trong bank chính (đọc từ phase1 — chắc chắn nhất vì
// file staging bị ghi đè mỗi mẻ, còn bank chính giữ mọi câu đã nhập)
const usedKebHard = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"))) {
    const ex = q.explanation_vi || "";
    let m = /「([^」]+)」の読み方は？/.exec(q.stem || "") || /「([^」]+)」と読む/.exec(q.stem || "");
    if (m) { usedKebHard.add(m[1]); continue; }
    m = /「([^」]+)」/.exec(ex); // cloze: ...「keb」... ở giữa câu
    if (m) { usedKebHard.add(m[1]); continue; }
    m = /^([^＝=（(]+?)\s*[＝=]\s*/.exec(ex); // keb = reading
    if (m) usedKebHard.add(m[1].trim());
  }
} catch { /* chưa có bank */ }
const usableFresh = usable.filter((w) => !usedKebHard.has(w.keb));
console.log(`tu moi cho me kho: ${usableFresh.length}/${usable.length}`);
const readings = usable.map((w) => w.reading);

// 1. 文脈規定: khoét keb trong câu Tanaka
const sameBand = (band, len) => usableFresh
  .filter((w) => w.band === band && Math.abs(w.keb.length - len) <= 2)
  .sort(() => Math.random() - 0.5);
const cloze = [];
for (const w of [...usableFresh].sort(() => Math.random() - 0.5)) {
  if (cloze.length >= N_CLOZE) break;
  if (!/[一-鿿]/.test(w.keb)) continue; // chỉ khoét chữ Hán cho chắc
  const hit = pairs.find((p) => p.jp.includes(w.keb) && p.jp.length >= 10 && p.jp.length <= 80);
  if (!hit) continue;
  const stem = blankWord(hit.jp, w.keb);
  if (!stem) continue;
  const d = sameBand(w.band, w.keb.length).filter((x) => x.keb !== w.keb).slice(0, 3).map((x) => x.keb);
  if (d.length < 3) continue;
  const choices = [...d, w.keb].sort(() => Math.random() - 0.5);
  cloze.push({
    id: `hd-c${cloze.length + 1}`, level: "N2", section: "vocab", qtype: "choice",
    mondai: "文脈規定",
    stem: `（　）に合うのは？\n${stem}（${hit.en}）`,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${stem.replace("＿＿", `「${w.keb}」`)} = ${w.reading} (${w.meaning})`,
    tags: ["bunmyaku", "bank:tanaka", "gloss:en", "diff:hard"],
  });
}

// 2. Bẫy gần âm (đọc) + đồng âm (表記)
const padRandom = (got, pool, n) => {
  const have = new Set(got);
  const more = [...pool].sort(() => Math.random() - 0.5);
  for (const x of more) { if (have.size >= n) break; have.add(x); }
  return [...have];
};
// Tránh trùng với đợt dễ: bỏ từ đã có stem tương ứng trong seed-n2-jmdict.json
let easyStems = new Set();
try {
  easyStems = new Set(JSON.parse(fs.readFileSync("data/seed-n2-jmdict.json", "utf8")).map((q) => q.stem));
} catch { /* đợt đầu chưa có file dễ */ }
const fresh = usableFresh.filter((w) =>
  ![`「${w.keb}」の読み方は？ (${w.meaning})`, `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`].some((s) => easyStems.has(s)));
console.log(`tu moi (chua co cau de): ${fresh.length}/${usable.length}`);
const targetStems = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"))) targetStems.add(q.stem);
} catch { /* chưa có bank */ }
const hardR = fresh.filter((w) => !targetStems.has(`「${w.keb}」の読み方は？ (${w.meaning})`)).slice(0, N_HARD).map((w, i) => {
  const d = padRandom(nearestReadings(w.reading, readings, 3), readings, 3);
  const choices = [...d, w.reading].sort(() => Math.random() - 0.5);
  return {
    id: `hd-r${i + 1}`, level: "N2", section: "vocab", qtype: "choice",
    mondai: "漢字読み",
    stem: `「${w.keb}」の読み方は？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.reading),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning}) — coi chừng gần âm!`,
    tags: ["kanji-reading", "bank:jmdict", "gloss:en", "diff:hard"],
  };
});
const hardH = [...fresh].sort(() => Math.random() - 0.5).filter((w) => !targetStems.has(`「${w.reading}」と読む漢字はどれ？ (${w.meaning})`)).slice(0, N_HARD).map((w, i) => {
  const homo = homophones(w.reading, usable).filter((k) => k !== w.keb);
  const sameKanji = usable.map((x) => x.keb).filter((k) => k !== w.keb && k[0] === w.keb[0]);
  const d = padRandom([...homo, ...sameKanji], usable.map((x) => x.keb), 3);
  const choices = [...d.slice(0, 3), w.keb].sort(() => Math.random() - 0.5);
  return {
    id: `hd-h${i + 1}`, level: "N2", section: "vocab", qtype: "choice",
    mondai: "表記",
    stem: `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning}) — coi chừng đồng âm!`,
    tags: ["hyoki", "bank:jmdict", "gloss:en", "diff:hard"],
  };
});

const seen = new Set();
const out = [...cloze, ...hardR, ...hardH].filter((q) => {
  if (new Set(q.choices).size < 4 || seen.has(q.stem)) return false;
  seen.add(q.stem);
  return true;
});
fs.writeFileSync("data/seed-n2-hard.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau kho (cloze ${cloze.length} + doc ${hardR.length} + 表記 ${hardH.length})`);
