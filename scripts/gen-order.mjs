// Sinh câu SẮP XẾP (並べ替え) từ câu thật Tanaka: kuromoji tách 4 cụm,
// xáo trộn, đáp án = hoán vị khôi phục thứ tự gốc (đúng duy nhất theo cấu tạo).
// Dùng: node scripts/gen-order.mjs [so-cau]
// Ra: data/seed-n1-order.json (chua nhap bank chinh — dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";
import { splitBunsetsu } from "../lib/order.ts";
import { loadGlossMap, viOf, glossTag } from "./gloss.mjs";

const glossMap = loadGlossMap();

const N = Number(process.argv[2]) || 200;
const pairs = JSON.parse(fs.readFileSync("data/bank-pairs.json", "utf8"));

const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

const shuffleIdx = (n) => {
  const a = [...Array(n).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const out = [];
const seen = new Set();
// Bỏ câu đã sinh ở mẻ trước
try {
  for (const q of JSON.parse(fs.readFileSync("data/seed-n1-order.json", "utf8"))) {
    if (q.explanation_vi) seen.add(q.explanation_vi.split(" (")[0]);
  }
} catch { /* mẻ đầu chưa có file */ }
for (const p of [...pairs].sort(() => Math.random() - 0.5)) {
  if (out.length >= N) break;
  const jp = p.jp.replace(/[「」『』]/g, "").trim();
  if (jp.length < 15 || jp.length > 60 || seen.has(jp)) continue;
  const toks = tokenizer.tokenize(jp).map((t) => ({
    surface: t.surface_form,
    pos: String(t.pos || "").split(",")[0],
  }));
  // Bỏ câu có từ lạ/ký hiệu khó tách
  if (toks.some((t) => /[A-Za-z0-9]/.test(t.surface))) continue;
  const chunks = splitBunsetsu(toks);
  if (!chunks || new Set(chunks).size < 4) continue;
  // Cụm quá ngắn (1 ký tự) hoặc quá chênh lệch → đoán mò bằng độ dài được → bỏ
  if (chunks.some((c) => c.length < 2 || c.length > 20)) continue;
  const lens = chunks.map((c) => c.length);
  if (Math.max(...lens) - Math.min(...lens) > 12) continue;
  seen.add(jp);
  const perm = shuffleIdx(4);
  if (perm.every((v, i) => v === i)) continue; // xáo ra đúng thứ tự gốc thì bỏ
  const choices = perm.map((k) => chunks[k]);
  // order[k] = vị trí trong choices của cụm đúng thứ k
  const order = chunks.map((c) => choices.indexOf(c));
  const s = viOf(glossMap, p.en);
  out.push({
    id: `od-${out.length + 1}`,
    level: "N1",
    section: "grammar",
    qtype: "order",
    mondai: "組み立て",
    stem: `★に入る文を、1～4の順に並べなさい。\n${choices.join(" ／ ")}`,
    choices,
    order,
    answer: 0,
    explanation_vi: `${chunks.join("")} (${s.text})`,
    tags: ["narabe", "bank:tanaka", glossTag(s.isVi), "diff:hard"],
  });
}
fs.writeFileSync("data/seed-n1-order.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau sap xep → data/seed-n1-order.json`);
