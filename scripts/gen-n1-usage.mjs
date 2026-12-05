// M4 用法 (cách dùng từ): câu thật Tanaka là đáp án đúng + 3 biến thể SAI có chủ đích:
// (a) tráo trợ từ を→が (phá vỡ kết trị tha động từ),
// (b) lặp trợ từ cách (Xは→Xはは — chắc chắn sai ngữ pháp),
// (c) thì/thời gian mâu thuẫn (明日…した / 昨日…する — đổi dạng cuối câu theo quy tắc).
// Câu nào không tạo đủ 3 biến thể khác nhau thì bỏ.
// Dùng: node scripts/gen-n1-usage.mjs [so-cau]
// Ra: data/seed-n1-usage.json
import fs from "node:fs";
import kuromoji from "kuromoji";

const N = Number(process.argv[2]) || 120;
const vocab = JSON.parse(fs.readFileSync("data/bank-vocab.json", "utf8"));
const { parseVendorFile } = await import("./import-n1-bank.mjs");

// Câu từ đoạn văn Yomitaku (trình độ N1 thật) tách theo 。— Tanaka quá sơ cấp,
// hầu như không chứa từ N1. Bỏ qua joho (bảng/biểu) và togo (so sánh A/B).
const SHARDS = ["js-bank-tanbun.js", "js-bank-chubun.js", "js-bank-chobun.js", "js-bank-shucho.js"];
const sentences = [];
for (const f of SHARDS) {
  for (const set of parseVendorFile(`data/vendor/yomitaku/${f}`)) {
    for (const s of String(set.passage || "").split("。")) {
      const jp = s.trim();
      if (jp.length >= 20 && jp.length <= 80) sentences.push(jp + "。");
    }
  }
}
console.log(`cau van: ${sentences.length}`);

const tokenizer = await new Promise((res, rej) => {
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => {
    if (e) rej(e);
    else res(t);
  });
});

// Quy tắc quá khứ đơn giản cho động từ/tính từ cuối câu (thất bại → null = bỏ câu)
function toPast(surface, pos, basic) {
  if (pos === "助動詞") {
    if (surface === "ます") return "ました";
    if (surface === "です") return "でした";
    if (surface === "だ") return "だった";
    if (surface === "た" || surface === "だ") return null;
    return null;
  }
  if (pos === "形容詞") {
    if (surface.endsWith("い")) return surface.slice(0, -1) + "かった";
    return null;
  }
  if (pos !== "動詞") return null;
  if (basic === "する") return "した";
  if (basic === "くる" || basic === "来る") return "きた";
  if (basic === "いく" || basic === "行く" || basic === "ゆく") return "いった";
  if (basic === "ある") return "あった";
  const last = basic[basic.length - 1];
  const stem = basic.slice(0, -1);
  if ("うつる".includes(last)) return stem + "った";
  if (last === "く") return stem + "いた";
  if (last === "ぐ") return stem + "いだ";
  if (last === "す") return stem + "した";
  if ("ぬぶむ".includes(last)) return stem + "んだ";
  if (last === "る") {
    // ichidan vs godan-る: heuristic — tiền tố e/i-dan thì -た
    const pre = basic[basic.length - 2] || "";
    if (/[いきしちにひみりぎじびぴえけせてねへめれげぜべぺ]/.test(pre)) return stem + "た";
    return stem + "った";
  }
  return null;
}
function toNonPast(surface, pos, basic) {
  if (surface === "ました") return "ます";
  if (surface === "でした") return "です";
  if (surface === "だった") return "だ";
  if (pos === "形容詞" && surface.endsWith("かった")) return surface.slice(0, -3) + "い";
  if (pos === "動詞" && surface.endsWith("た")) {
    if (surface.endsWith("した") && (basic === "する" || surface.length <= 3)) return basic;
    if (surface.endsWith("きた")) return basic;
    if (surface.endsWith("いった")) return basic;
    if (surface.endsWith("った") || surface.endsWith("いた") || surface.endsWith("いだ") || surface.endsWith("した") || surface.endsWith("んだ")) return basic;
  }
  return null;
}

const FUTURE = ["明日", "来週", "来月", "来年", "今後", "これから"];
const PAST = ["昨日", "去年", "先週", "先月", "さっき", "たった今"];

const kebSet = new Set();
for (const w of vocab) {
  const k = w.kanji[0];
  if (!k || ![...k].some((c) => /[一-鿿]/.test(c))) continue;
  if ([...k].some((c) => /[々〆〇]/.test(c))) continue;
  kebSet.add(k);
}
const kebs = [...kebSet];
console.log(`tu N1: ${kebs.length}`);
const pairToks = [];
for (const jp of sentences) {
  if (/[A-Za-z]/.test(jp)) continue;
  if (![...kebs].some((k) => jp.includes(k))) continue;
  pairToks.push({ jp, toks: tokenizer.tokenize(jp) });
}
console.log(`cau chua tu N1: ${pairToks.length}`);

function corrupt(s, toks) {
  const out = [];
  // (a) を→が đầu tiên (sau danh từ)
  const wo = toks.findIndex((t, i) => t.surface_form === "を" && i > 0);
  if (wo > 0) {
    const c = toks.map((t, i) => (i === wo ? "が" : t.surface_form)).join("");
    if (c !== s) out.push(c);
  }
  // (b) lặp trợ từ cách đầu tiên (chắc chắn sai ngữ pháp)
  const pIdx = toks.findIndex((t) => ["は", "が", "を", "に", "で", "へ", "と"].includes(t.surface_form));
  if (pIdx >= 0) {
    const c = toks.map((t, i) => (i === pIdx ? t.surface_form + t.surface_form : t.surface_form)).join("");
    if (c !== s && !out.includes(c)) out.push(c);
  }
  // (c) thì mâu thuẫn với trạng ngữ thời gian
  const hasFut = FUTURE.some((w) => s.includes(w));
  const hasPast = PAST.some((w) => s.includes(w));
  if (hasFut !== hasPast) {
    const core = toks.filter((t) => t.surface_form !== "。");
    const last = core[core.length - 1];
    if (last) {
      const swapped = hasFut ? toPast(last.surface_form, String(last.pos || "").split(",")[0], last.basic_form) : toNonPast(last.surface_form, String(last.pos || "").split(",")[0], last.basic_form);
      if (swapped) {
        const c = core.map((t, i) => (i === core.length - 1 ? swapped : t.surface_form)).join("") + (s.endsWith("。") ? "。" : "");
        if (c !== s && !out.includes(c)) out.push(c);
      }
    }
  }
  // (d) xóa が/を đầu tiên (thiếu cách tố bắt buộc — thường sai)
  const del = toks.findIndex((t) => t.surface_form === "が" || t.surface_form === "を");
  if (del > 0) {
    const c = toks.map((t, i) => (i === del ? "" : t.surface_form)).join("");
    if (c !== s && !out.includes(c)) out.push(c);
  }
  return [...new Set(out)];
}

const out = [];
const usedJp = new Set();
for (const w of [...kebs].sort(() => Math.random() - 0.5)) {
  if (out.length >= N) break;
  const hit = pairToks.find((p) => !usedJp.has(p.jp) && p.jp.includes(w));
  if (!hit) continue;
  const bad = corrupt(hit.jp, hit.toks).filter((c) => c.includes(w)).slice(0, 3);
  if (bad.length < 3) continue;
  usedJp.add(hit.jp);
  const choices = [...bad, hit.jp].sort(() => Math.random() - 0.5);
  if (new Set(choices).size < 4) continue;
  out.push({
    id: `us-${out.length + 1}`,
    level: "N1",
    section: "vocab",
    qtype: "choice",
    mondai: "用法",
    stem: `「${w}」の使い方が正しい文はどれか。`,
    choices,
    answer: choices.indexOf(hit.jp),
    explanation_vi: `正しいのは原文: ${hit.jp}`,
    tags: ["youhou", "bank:yomitaku", "diff:auto", "gloss:en"],
  });
}
fs.writeFileSync("data/seed-n1-usage.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau 用法 → data/seed-n1-usage.json`);
