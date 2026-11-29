// Sinh câu 表記 (đọc → chữ Hán) từ bank có sẵn + kuromoji verify reading.
// Dùng: node scripts/gen-vocab.mjs [so-cau]  → ghi data/seed-n2-gen.json
import fs from "node:fs";
import kuromoji from "kuromoji";

const kata2hira = (s) => String(s || "").replace(/[ァ-ン]/g, (c) =>
  String.fromCharCode(c.charCodeAt(0) - 0x60));

// 1. Bank từ phase1 (câu kanji-reading đã được duyệt): kanji / reading / nghĩa
// Dedup theo kanji (seed gốc có từ lặp như 残業 ở 2 câu) để đề không trùng.
const phase1 = JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"));
const bankRaw = [];
for (const q of phase1) {
  const m = /^(.+?)\s*=\s*([ぁ-んァ-ンー]+)\s*\((.+)\)\s*$/.exec(String(q.explanation_vi || ""));
  const k = /「(.+)」/.exec(String(q.stem || ""));
  if (m && k && k[1] === m[1]) bankRaw.push({ kanji: m[1], reading: kata2hira(m[2]), meaning: m[3].trim() });
}
const bank = [...new Map(bankRaw.map((w) => [w.kanji, w])).values()];
if (bank.length < bankRaw.length) console.log(`bank dedup: ${bankRaw.length} → ${bank.length} từ`);

// 2. kuromoji QA gate
const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));
const verified = [];
for (const w of bank) {
  const toks = tokenizer.tokenize(w.kanji);
  const rd = kata2hira(toks.length === 1 ? toks[0].reading : null);
  if (rd === w.reading) verified.push(w);
  else console.log(`  skip (kuromoji đọc khác): ${w.kanji} seed=${w.reading} vs dic=${rd || toks.map((t) => t.surface_form).join("+")}`);
}
console.log(`verified: ${verified.length}/${bank.length}`);

// 3. Sinh 表記: cho reading → chọn kanji (đáp án + 3 nhiễu cùng độ dài nếu có)
const N = Math.min(Number(process.argv[2]) || 30, verified.length);
const shuffled = [...verified].sort(() => Math.random() - 0.5);
const picked = shuffled.slice(0, N);
const out = picked.map((w, i) => {
  const sameLen = verified.filter((x) => x.kanji !== w.kanji && x.kanji.length === w.kanji.length && x.reading !== w.reading);
  const others = verified.filter((x) => x.kanji !== w.kanji && x.reading !== w.reading && !sameLen.includes(x));
  const distract = [...sameLen, ...others].sort(() => Math.random() - 0.5).slice(0, 3).map((x) => x.kanji);
  const choices = [...distract, w.kanji].sort(() => Math.random() - 0.5);
  return {
    id: `gen-hk${i + 1}`,
    level: "N2",
    section: "vocab",
    qtype: "choice",
    stem: `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`,
    choices,
    answer: choices.indexOf(w.kanji),
    explanation_vi: `${w.kanji} = ${w.reading} (${w.meaning})`,
    tags: ["hyoki", "gen:kuromoji"],
  };
});
fs.writeFileSync("data/seed-n2-gen.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} câu → data/seed-n2-gen.json`);
