// Câu KHÓ: 文脈規定 (điền từ vào câu thật Tanaka) + bẫy gần âm/đồng âm.
// Dùng: node scripts/gen-bank-hard.mjs [cloze] [hardMoiChieu]
// Ra: data/seed-n1-hard.json (chua nhap bank chinh — dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";
import { nearestReadings, homophones, sharedKanji, nearMissHyoki } from "../lib/distractors.ts";
import { loadGlossMap, viOf, glossTag } from "./gloss.mjs";

const glossMap = loadGlossMap();

const N_CLOZE = Number(process.argv[2]) || 400;
const N_HARD = Number(process.argv[3]) || 200;
const vocab = JSON.parse(fs.readFileSync("data/bank-vocab.json", "utf8"));
const pairs = JSON.parse(fs.readFileSync("data/bank-pairs.json", "utf8"));

const kata2hira = (s) => String(s || "").replace(/[ァ-ン]/g, (c) =>
  String.fromCharCode(c.charCodeAt(0) - 0x60));
const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

// kuromoji-verify như gen-bank-questions + POS của từ (để nhiễu cùng từ loại)
const usable = [];
for (const w of vocab) {
  const keb = w.kanji[0];
  if (!keb || /[々〆〇]/.test(keb)) continue;
  const toks = tokenizer.tokenize(keb);
  if (toks.length !== 1 || !toks[0].reading) continue;
  if (kata2hira(toks[0].reading) !== w.reading) continue;
  const g = viOf(glossMap, w.gloss_en);
  usable.push({
    keb, reading: w.reading, meaning: g.text, vi: g.isVi, band: w.band,
    pos: String(toks[0].pos || "").split(",")[0],
  });
}
console.log(`usable: ${usable.length}/${vocab.length}`);

// Bỏ từ đã có trong bank chính (đọc từ phase1 — chắc chắn nhất vì
// file staging bị ghi đè mỗi mẻ, còn bank chính giữ mọi câu đã nhập)
const usedKebHard = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"))) {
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

// 1. 文脈規定: khoét đúng RANH GIỚI TỪ (kuromoji token), không khoét dở từ
//    (bug cũ: khoét「期」trong「期待」). Câu dài 20–80 ký tự, KHÔNG cho bản dịch
//    gợi ý trong stem (đề thật JLPT không dịch). Nhiễu ưu tiên:
//    đồng âm > cùng chữ Hán đầu > cùng band + cùng POS > random.
const cloze = [];
const kebByPosBand = new Map(); // `${pos}|${band}` → words (lấy từ CẢ bank)
for (const w of usable) {
  const k = `${w.pos}|${w.band}`;
  if (!kebByPosBand.has(k)) kebByPosBand.set(k, []);
  kebByPosBand.get(k).push(w);
}
// Tiền xử lý 1 lần: câu 20–80 ký tự + tập token surfaces (tìm keb theo ranh giới từ)
const pairToks = [];
for (const p of pairs) {
  const jp = String(p.jp || "").replace(/[「」『』]/g, "").trim();
  if (jp.length < 10 || jp.length > 60) continue;
  const toks = tokenizer.tokenize(jp);
  pairToks.push({ jp, en: p.en, set: new Set(toks.map((t) => t.surface_form)) });
}
console.log(`cau vi du dung duoc: ${pairToks.length}/${pairs.length}`);
pairToks.sort(() => Math.random() - 0.5);
const usedJp = new Set();
// Đáp án được lấy từ CẢ bank (từ quen nhưng ngữ cảnh MỚI — đúng tinh thần
// 文脈規定: kiểm tra cách dùng trong câu, không kiểm tra độ lạ của từ).
// Chống trùng bằng stem (câu khác nhau là câu hỏi khác nhau).
const targetStemsCloze = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"))) targetStemsCloze.add(q.stem);
} catch { /* chưa có bank */ }
for (const w of [...usable].sort(() => Math.random() - 0.5)) {
  if (cloze.length >= N_CLOZE) break;
  if (!/[一-鿿]/.test(w.keb)) continue;
  const hit = pairToks.find((p) => !usedJp.has(p.jp) && p.set.has(w.keb) && p.jp.includes(w.keb));
  if (!hit) continue;
  usedJp.add(hit.jp);
  const jp = hit.jp;
  const blanked = jp.slice(0, jp.indexOf(w.keb)) + "＿＿" +
    jp.slice(jp.indexOf(w.keb) + w.keb.length);
  if (jp.indexOf(w.keb) !== jp.lastIndexOf(w.keb)) continue; // xuất hiện 2 lần → mơ hồ

  const homo = homophones(w.reading, usable).filter((k) => k !== w.keb);
  const kanji = sharedKanji(w.keb, usable);
  const samePB = (kebByPosBand.get(`${w.pos}|${w.band}`) || [])
    .filter((x) => x.keb !== w.keb && Math.abs([...x.keb].length - [...w.keb].length) <= 1)
    .sort(() => Math.random() - 0.5).map((x) => x.keb);
  const picked = [...new Set([...homo, ...kanji, ...samePB])].slice(0, 3);
  const plausible = picked.filter((k) => homo.includes(k) || kanji.includes(k) || samePB.includes(k)).length;
  if (picked.length < 3 || plausible < 2) continue; // thiếu bẫy "suýt đúng" → bỏ câu
  const choices = [...picked, w.keb].sort(() => Math.random() - 0.5);
  const s = viOf(glossMap, hit.en);
  const stem = `（　）に入れるのに最もよいものを、1～4から一つ選びなさい。\n${blanked}`;
  if (targetStemsCloze.has(stem)) continue;
  targetStemsCloze.add(stem);
  cloze.push({
    id: `hd-c${cloze.length + 1}`, level: "N1", section: "vocab", qtype: "choice",
    mondai: "文脈規定",
    stem,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${blanked.replace("＿＿", `「${w.keb}」`)} = ${w.reading} (${w.meaning}) — ${s.text}`,
    tags: ["bunmyaku", "bank:tanaka", glossTag(w.vi && s.isVi), "diff:hard"],
  });
}

// 2. Bẫy gần âm (đọc) + đồng âm (表記) — KHÔNG gợi ý nghĩa trong stem
//    (đề thật không cho nghĩa; phải nhận ra mặt chữ + đọc thật).
const padRandom = (got, pool, n) => {
  const have = new Set(got);
  const more = [...pool].sort(() => Math.random() - 0.5);
  for (const x of more) { if (have.size >= n) break; have.add(x); }
  return [...have];
};
// Tránh trùng với đợt dễ: bỏ từ đã có stem tương ứng trong seed-n1-jmdict.json
let easyStems = new Set();
try {
  easyStems = new Set(JSON.parse(fs.readFileSync("data/seed-n1-jmdict.json", "utf8")).map((q) => q.stem));
} catch { /* đợt đầu chưa có file dễ */ }
const fresh = usableFresh.filter((w) =>
  ![`「${w.keb}」の読み方は？ (${w.meaning})`, `「${w.reading}」と読む漢字はどれ？ (${w.meaning})`].some((s) => easyStems.has(s)));
console.log(`tu moi (chua co cau de): ${fresh.length}/${usable.length}`);
const targetStems = new Set();
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"))) targetStems.add(q.stem);
} catch { /* chưa có bank */ }
const hardR = fresh.filter((w) => !targetStems.has(`「${w.keb}」の読み方は？`)).slice(0, N_HARD).map((w, i) => {
  const near = nearestReadings(w.reading, readings, 5);
  // Ưu tiên nhiễu cùng độ dài kana (khó loại trừ bằng mắt)
  const sameLen = near.filter((r) => [...r].length === [...w.reading].length);
  const d = padRandom([...sameLen, ...near], readings, 3).slice(0, 3);
  const choices = [...d, w.reading].sort(() => Math.random() - 0.5);
  return {
    id: `hd-r${i + 1}`, level: "N1", section: "vocab", qtype: "choice",
    mondai: "漢字読み",
    stem: `「${w.keb}」の読み方は？`,
    choices, answer: choices.indexOf(w.reading),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning}) — coi chừng gần âm!`,
    tags: ["kanji-reading", "bank:jmdict", glossTag(w.vi), "diff:hard"],
  };
});
const hardH = [...fresh].sort(() => Math.random() - 0.5).filter((w) => !targetStems.has(`「${w.reading}」と読む漢字はどれ？`)).slice(0, N_HARD).map((w, i) => {
  const homo = homophones(w.reading, usable).filter((k) => k !== w.keb);
  const near = nearMissHyoki(w.keb, w.reading, usable, 5);
  const sameKanji = sharedKanji(w.keb, usable);
  const d = padRandom([...homo, ...near, ...sameKanji], usable.map((x) => x.keb), 3);
  const choices = [...d.slice(0, 3), w.keb].sort(() => Math.random() - 0.5);
  return {
    id: `hd-h${i + 1}`, level: "N1", section: "vocab", qtype: "choice",
    mondai: "表記",
    stem: `「${w.reading}」と読む漢字はどれ？`,
    choices, answer: choices.indexOf(w.keb),
    explanation_vi: `${w.keb} = ${w.reading} (${w.meaning}) — coi chừng đồng âm!`,
    tags: ["hyoki", "bank:jmdict", glossTag(w.vi), "diff:hard"],
  };
});

const seen = new Set();
const out = [...cloze, ...hardR, ...hardH].filter((q) => {
  if (new Set(q.choices).size < 4 || seen.has(q.stem)) return false;
  seen.add(q.stem);
  return true;
});
fs.writeFileSync("data/seed-n1-hard.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau kho (cloze ${cloze.length} + doc ${hardR.length} + 表記 ${hardH.length})`);
