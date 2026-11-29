// Dựng bank N2 từ dataset thật (chạy 1 lần, ra file trung gian gitignored):
// - data/bank-kanji.json: chữ Hán band N3N2 (jlpt cũ = 2) + readings/meanings
// - data/bank-vocab.json: từ JMdict có chữ Hán toàn band N5..N3N2 (≤3000, common trước)
// - data/bank-pairs.json: cặp câu JP-EN (manythings/Tanaka) để dành làm nghe/đọc
// Dùng: node scripts/bank-build.mjs
import fs from "node:fs";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import { parseKanjidic } from "../lib/kanjidic.ts";
import { parseEntries, kanjiChars, entryBand } from "../lib/jmdict.ts";

const readGz = (p) => fs.readFileSync(p);
const gunzip = (buf) => zlib.gunzipSync(buf).toString("utf8");

// 1. Kanji
console.log("doc kanjidic2...");
const kanji = parseKanjidic(gunzip(readGz("data/raw/kanjidic2.xml.gz")));
const jlptOf = new Map(kanji.map((k) => [k.char, k.jlpt]));
const n3n2 = kanji.filter((k) => k.band === "N3N2" && (k.on.length > 0 || k.kun.length > 0));
console.log(`kanji: ${kanji.length} total, band N3N2 co reading: ${n3n2.length}`);
fs.writeFileSync("data/bank-kanji.json", JSON.stringify(n3n2.map((k) => ({
  char: k.char, on: k.on, kun: k.kun, meanings: k.meanings.slice(0, 3), freq: k.freq,
})), "utf8"));

// 2. Vocab JMdict (stream theo <entry> để nhẹ RAM)
console.log("doc jmdict...");
const raw = gunzip(readGz("data/raw/JMdict_e.gz"));
const chunks = raw.split(/<entry>/);
console.log(`entries: ${chunks.length - 1}`);
const known = (ch) => jlptOf.get(ch) ?? null;
const kept = [];
for (let i = 1; i < chunks.length; i++) {
  const body = chunks[i].split("</entry>")[0];
  if (!body.includes("<gloss>")) continue;
  const [e] = parseEntries(`<entry>${body}</entry>`);
  if (!e || e.readings.length === 0 || e.glosses.length === 0) continue;
  if (e.readings.some((r) => /[A-Za-z]/.test(r))) continue; // bỏ mục ngoại lai
  const band = entryBand(e, known);
  if (band === "N1") continue;
  const kchars = [...new Set(e.kanji.flatMap(kanjiChars))];
  if (kchars.length > 0 && kchars.some((c) => !jlptOf.has(c))) continue; // chữ Hán lạ
  if (band === "UNK" && !e.common) continue; // kana-only hiếm thì bỏ
  kept.push({
    kanji: e.kanji.slice(0, 3),
    reading: e.readings[0],
    gloss_en: e.glosses.slice(0, 2).join(" / "),
    band,
    common: e.common,
  });
  if (kept.length >= 20000) break; // trần an toàn, lọc tiếp bên dưới
}
const BAND_RANK = { N3N2: 0, N4: 1, N5: 2, UNK: 3 };
kept.sort((a, b) => (BAND_RANK[a.band] - BAND_RANK[b.band]) || (Number(b.common) - Number(a.common)));
const vocab = kept.slice(0, 3000);
const stat = {};
for (const v of vocab) stat[v.band] = (stat[v.band] || 0) + 1;
console.log(`vocab giu: ${vocab.length} (band: ${JSON.stringify(stat)}, common: ${vocab.filter((v) => v.common).length})`);
fs.writeFileSync("data/bank-vocab.json", JSON.stringify(vocab, "utf8"));

// 3. Cặp câu JP-EN (manythings)
console.log("doc jpn-eng pairs...");
let pairsText = "";
try {
  pairsText = execFileSync("unzip", ["-p", "data/raw/jpn-eng.zip"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
} catch {
  console.log("khong co lenh unzip — bo qua pairs (cai sau cung duoc)");
}
if (pairsText) {
  const pairs = [];
  for (const line of pairsText.split("\n")) {
    const [en, jp, meta] = line.split("\t");
    if (!en || !jp || jp.length > 120) continue;
    const id = /#(\d+)\s*\(/.exec(meta || "");
    pairs.push({ jp: jp.trim(), en: en.trim(), tatoeba: id ? Number(id[1]) : null });
    if (pairs.length >= 15000) break;
  }
  console.log(`pairs: ${pairs.length}`);
  fs.writeFileSync("data/bank-pairs.json", JSON.stringify(pairs, "utf8"));
}
console.log("xong.");
