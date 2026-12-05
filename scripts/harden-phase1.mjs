// Nâng cấp câu DỄ cũ trong bank chính thành câu KHÓ tại chỗ:
// - 漢字読み/表記: nhiễu random → bẫy gần âm/đồng âm; bỏ gợi ý nghĩa trong stem.
// - 文脈規定 cũ: bỏ bản dịch gợi ý; nhiễu → đồng âm/cùng chữ Hán/cùng từ loại.
// Dùng: node scripts/harden-phase1.mjs [--apply]
import fs from "node:fs";
import kuromoji from "kuromoji";
import { nearestReadings, homophones, sharedKanji, nearMissHyoki } from "../lib/distractors.ts";

const F = "data/seed-n2-phase1.json";
const APPLY = process.argv.includes("--apply");
const vocab = JSON.parse(fs.readFileSync("data/bank-vocab.json", "utf8"));
const kata2hira = (s) => String(s || "").replace(/[ァ-ン]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

const usable = [];
for (const w of vocab) {
  const keb = w.kanji[0];
  if (!keb || /[々〆〇]/.test(keb)) continue;
  const toks = tokenizer.tokenize(keb);
  if (toks.length !== 1 || !toks[0].reading) continue;
  if (kata2hira(toks[0].reading) !== w.reading) continue;
  usable.push({ keb, reading: w.reading, band: w.band, pos: String(toks[0].pos || "").split(",")[0] });
}
const byKeb = new Map(usable.map((w) => [w.keb, w]));
const readings = usable.map((w) => w.reading);
const kebs = usable.map((w) => w.keb);
const pb = new Map();
for (const w of usable) {
  const k = `${w.pos}|${w.band}`;
  if (!pb.has(k)) pb.set(k, []);
  pb.get(k).push(w);
}
const shuffle = (a) => a.sort(() => Math.random() - 0.5);
const tag = (q) => q.tags.includes("diff:hard") ? q.tags : [...q.tags, "diff:hard"];

let nR = 0, nH = 0, nC = 0, skipR = 0, skipH = 0, skipC = 0;
const j = JSON.parse(fs.readFileSync(F, "utf8"));
for (const q of j) {
  if (q.section !== "vocab" || q.qtype !== "choice") continue;
  let m;
  // 1. 漢字読み (cũ có gợi ý nghĩa) → bỏ nghĩa + bẫy gần âm
  if ((m = /^「(.+)」の読み方は？/.exec(q.stem || ""))) {
    const keb = m[1];
    const w = byKeb.get(keb);
    if (!w) { skipR++; continue; }
    const near = nearestReadings(w.reading, readings, 5);
    const sameLen = near.filter((r) => [...r].length === [...w.reading].length);
    const d = [...new Set([...sameLen, ...near])].slice(0, 3);
    if (d.length < 3) { skipR++; continue; }
    const choices = shuffle([...d, w.reading]);
    q.stem = `「${keb}」の読み方は？`;
    q.choices = choices;
    q.answer = choices.indexOf(w.reading);
    q.tags = tag(q);
    nR++;
  }
  // 2. 表記 (cũ có gợi ý nghĩa) → bỏ nghĩa + bẫy đồng âm
  else if ((m = /^「(.+)」と読む漢字はどれ？/.exec(q.stem || ""))) {
    const reading = m[1];
    const ansKeb = q.choices[q.answer];
    const w = byKeb.get(ansKeb);
    if (!w || w.reading !== reading) { skipH++; continue; }
    const homo = homophones(reading, usable).filter((k) => k !== ansKeb);
    const near = nearMissHyoki(ansKeb, reading, usable, 5);
    const kanji = sharedKanji(ansKeb, usable);
    const d = [...new Set([...homo, ...near, ...kanji, ...shuffle(kebs)])].filter((k) => k !== ansKeb).slice(0, 3);
    if (d.length < 3) { skipH++; continue; }
    const choices = shuffle([...d, ansKeb]);
    q.stem = `「${reading}」と読む漢字はどれ？`;
    q.choices = choices;
    q.answer = choices.indexOf(ansKeb);
    q.tags = tag(q);
    nH++;
  }
  // 3. 文脈規定 cũ (dòng đầu （　）に合うのは？ + đuôi bản dịch) → form mới + bẫy mới
  else if (q.mondai === "文脈規定" && (q.stem || "").startsWith("（　）に合うのは？")) {
    const km = /「([^」]+)」/.exec(q.explanation_vi || "");
    if (!km) { skipC++; continue; }
    const keb = km[1];
    const w = byKeb.get(keb);
    const lines = q.stem.split("\n");
    const sent = lines[lines.length - 1].replace(/（[^）]*）$/, "");
    if (!sent.includes("＿＿")) { skipC++; continue; }
    const newStem = `（　）に入れるのに最もよいものを、1～4から一つ選びなさい。\n${sent}`;
    let upgraded = false;
    if (w) {
      const homo = homophones(w.reading, usable).filter((k) => k !== keb);
      const kanji = sharedKanji(keb, usable);
      const samePB = (pb.get(`${w.pos}|${w.band}`) || [])
        .filter((x) => x.keb !== keb && Math.abs([...x.keb].length - [...keb].length) <= 1)
        .sort(() => Math.random() - 0.5).map((x) => x.keb);
      const picked = [...new Set([...homo, ...kanji, ...samePB])].slice(0, 3);
      const plausible = picked.filter((k) => homo.includes(k) || kanji.includes(k) || samePB.includes(k)).length;
      if (picked.length === 3 && plausible >= 2 && !picked.includes(keb)) {
        const choices = shuffle([...picked, keb]);
        q.choices = choices;
        q.answer = choices.indexOf(keb);
        upgraded = true;
      }
    }
    q.stem = newStem;
    q.tags = tag(q);
    if (upgraded) nC++; else skipC++;
  }
}
console.log(`nang cap: doc ${nR} (skip ${skipR}) | 表記 ${nH} (skip ${skipH}) | cloze doi nhieu ${nC} + lot hint ${skipC}`);
if (APPLY) {
  fs.writeFileSync(F, JSON.stringify(j, null, 1) + "\n");
  console.log(`da ghi ${F} (${j.length} cau)`);
} else console.log("dry-run (them --apply de ghi that)");
