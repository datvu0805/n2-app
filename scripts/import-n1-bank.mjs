// Import bank N1 ngoài (Kumitaku ngữ pháp + Yomitaku đọc hiểu — MIT, câu mock gốc):
// parse window.BANK.push(...) từ file vendor → schema questions của app (level N1).
// explanation giữ tiếng Trung + tag gloss:zh (dịch sang Việt ở translate-zh-vi.mjs).
// Dùng: node scripts/import-n1-bank.mjs
import fs from "node:fs";

export function parseVendorFile(path) {
  // Vendor là object literal JS (không phải JSON strict: có thể chứa dấu " trong chuỗi).
  // Chạy trong Function scope với stub `window` cục bộ — chỉ thu thập BANK.push(...).
  const t = fs.readFileSync(path, "utf8");
  const stub = { BANK: [] };
  new Function("window", t)(stub);
  if (!Array.isArray(stub.BANK) || stub.BANK.length === 0) throw new Error(`empty BANK in ${path}`);
  return stub.BANK;
}

const MONDAI = {
  bun1: "文法1", kumi: "組み立て",
  tanbun: "短文", chubun: "中文", chobun: "長文",
  shucho: "主張", joho: "情報検索", togo: "統合理解",
};

const BANK_TAG = { km: "bank:kumitaku", ym: "bank:yomitaku" };

export function toOurQuestion(raw, set, prefix) {
  if (!raw || !Array.isArray(raw.options) || raw.options.length !== 4) {
    throw new Error(`bad options in ${set && set.id}`);
  }
  if (!Number.isInteger(raw.answer) || raw.answer < 0 || raw.answer > 3) {
    throw new Error(`bad answer in ${set && set.id}`);
  }
  const idx = set.questions.indexOf(raw);
  const hasAB = typeof set.passageA === "string" && typeof set.passageB === "string";
  const isReading = (typeof set.passage === "string" && set.passage.length > 0) || hasAB;
  const passage = typeof set.passage === "string" && set.passage.length > 0
    ? set.passage
    : (hasAB ? `【文A】\n${set.passageA}\n\n【文B】\n${set.passageB}` : undefined);
  // kumi/reading dùng stem mẫu chung (「彼は ＿＿…」, 「筆者が最も…」) — tiền tố
  // tên set (duy nhất mỗi set) để phân biệt; kumi đánh thêm số thứ tự trong set
  // vì cùng set có thể lặp mẫu câu; bun1 giữ stem gốc.
  const needsCtx = set.typeKey === "kumi" || isReading;
  const idBase = set.id.startsWith(`${prefix}-`) ? set.id : `${prefix}-${set.id}`;
  const stem = !needsCtx ? raw.q
    : set.typeKey === "kumi" ? `【${set.title}・問${idx + 1}】${raw.q}` : `【${set.title}】${raw.q}`;
  return {
    id: `${idBase}-q${idx + 1}`,
    level: "N1",
    section: isReading ? "reading" : "grammar",
    qtype: "choice",
    ...(isReading ? { passage } : {}),
    mondai: MONDAI[set.typeKey] || set.typeKey,
    stem,
    choices: [...raw.options],
    answer: raw.answer,
    explanation_vi: (raw.explain || []).join(" / "),
    tags: [BANK_TAG[prefix] || `bank:${prefix}`, "gloss:zh", `trap:${raw.label || "?"}`],
  };
}

const isMain = (process.argv[1] || "").replace(/\\/g, "/").endsWith("scripts/import-n1-bank.mjs");
if (isMain) {
  const kmShards = ["data/vendor/kumitaku/js-bank-bun1.js", "data/vendor/kumitaku/js-bank-kumi.js"];
  const ymShards = [
    "data/vendor/yomitaku/js-bank-tanbun.js", "data/vendor/yomitaku/js-bank-chubun.js",
    "data/vendor/yomitaku/js-bank-chobun.js", "data/vendor/yomitaku/js-bank-shucho.js",
    "data/vendor/yomitaku/js-bank-joho.js", "data/vendor/yomitaku/js-bank-togo.js",
  ];
  const grammar = kmShards.flatMap((f) =>
    parseVendorFile(f).flatMap((set) => set.questions.map((q) => toOurQuestion(q, set, "km"))));
  const reading = ymShards.flatMap((f) =>
    parseVendorFile(f).flatMap((set) => set.questions.map((q) => toOurQuestion(q, set, "ym"))));
  fs.writeFileSync("data/seed-n1-grammar.json", JSON.stringify(grammar, null, 1) + "\n");
  fs.writeFileSync("data/seed-n1-reading.json", JSON.stringify(reading, null, 1) + "\n");
  console.log(`grammar: ${grammar.length} → data/seed-n1-grammar.json`);
  console.log(`reading: ${reading.length} → data/seed-n1-reading.json`);
}
