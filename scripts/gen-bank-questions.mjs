// Sinh câu hỏi từ bank JMdict (表記 2 chiều), kuromoji QA như gen-vocab.
// Dùng: node scripts/gen-bank-questions.mjs [gioi-han-moi-chieu]
// Ra: data/seed-n2-jmdict.json (chua nhap bank chinh — chay import-seed dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";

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
  usable.push({ keb, reading: w.reading, meaning: w.gloss_en });
}
console.log(`kha dung sau kuromoji: ${usable.length}/${bank.length}`);

// Bỏ từ đã có trong bank chính (đọc từ phase1 — file staging bị ghi đè mỗi mẻ)
const usedKeb = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"))) {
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
  for (const q of JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"))) targetStems.add(q.stem);
} catch { /* chưa có bank */ }
const pool = fresh.filter((w) =>
  !targetStems.has(`「${w.keb}」の読み方は？ (${w.meaning})`) &&
  !targetStems.has(`「${w.reading}」と読む漢字はどれ？ (${w.meaning})`));
console.log(`pool sau loai stem trung bank: ${pool.length}`);

const pickDistract = (arr, key, val, n = 3) => {
  const sameLen = arr.filter((x) => x[key] !== val && x[key].length === val.length);
  const rest = arr.filter((x) => x[key] !== val && !sameLen.includes(x));
  return [...sameLen, ...rest].sort(() => Math.random() - 0.5).slice(0, n).map((x) => x[key]);
};

const out = [];
const mkReading = pool.slice(0, N).map((w, i) => {
  const d = pickDistract(usable, "reading", w.reading);
  const choices = [...d, w.reading].sort(() => Math.random() - 0.5);
  return {
    id: `jd-r${i + 1}`, level: "N2", section: "vocab", qtype: "choice",
    stem: `「${w.keb}」の読み方は？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.reading),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning})`,
    tags: ["kanji-reading", "bank:jmdict", "gloss:en"],
  };
});
const mkHyouki = [...pool].sort(() => Math.random() - 0.5).slice(0, N).map((w, i) => {
  const d = pickDistract(usable, "keb", w.keb);
  const choices = [...d, w.keb].sort(() => Math.random() - 0.5);
  return {
    id: `jd-h${i + 1}`, level: "N2", section: "vocab", qtype: "choice",
    stem: `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning})`,
    tags: ["hyoki", "bank:jmdict", "gloss:en"],
  };
});
out.push(...mkReading, ...mkHyouki);
fs.writeFileSync("data/seed-n2-jmdict.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau → data/seed-n2-jmdict.json`);
