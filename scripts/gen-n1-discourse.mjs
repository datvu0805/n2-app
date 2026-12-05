// M7 文章の文法 (ngữ pháp trong đoạn văn) — dạng 接続:
// khoét liên từ đầu câu trong đoạn Yomitaku, nhiễu = liên từ cùng nhóm (khó) + khác nhóm.
// Dùng: node scripts/gen-n1-discourse.mjs [so-cau]
// Ra: data/seed-n1-discourse.json
import fs from "node:fs";
import { parseVendorFile } from "./import-n1-bank.mjs";

const N = Number(process.argv[2]) || 120;

// Nhóm liên từ: nhiễu ưu tiên cùng nhóm (khó phân biệt), thiếu mới lấy nhóm khác
const GROUPS = [
  ["しかし", "だが", "ところが", "けれども", "それでも"],
  ["そのため", "したがって", "それで", "ゆえに", "そこで"],
  ["また", "さらに", "加えて", "そのうえ", "しかも"],
  ["つまり", "すなわち", "要するに"],
  ["一方", "逆に", "それに対して", "一方で"],
  ["なぜなら", "というのも"],
  ["例えば", "たとえば"],
];
const ALL = GROUPS.flat();
const groupOf = (c) => GROUPS.find((g) => g.includes(c)) || [c];

const SHARDS = ["js-bank-tanbun.js", "js-bank-chubun.js", "js-bank-chobun.js", "js-bank-shucho.js", "js-bank-togo.js"];
const out = [];
const usedBlank = new Set();
outer:
for (const f of [...SHARDS].sort(() => Math.random() - 0.5)) {
  for (const set of [...parseVendorFile(`data/vendor/yomitaku/${f}`)].sort(() => Math.random() - 0.5)) {
    if (out.length >= N) break outer;
    const text = set.typeKey === "togo" ? `【文A】\n${set.passageA}\n\n【文B】\n${set.passageB}` : String(set.passage || "");
    const sents = text.split(/(?<=。)/).map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < sents.length; i++) {
      if (out.length >= N) break;
      const m = new RegExp(`^(${ALL.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})[、，,]`).exec(sents[i]);
      if (!m) continue;
      const conj = m[1];
      if (usedBlank.has(sents[i])) continue;
      // ngữ cảnh: tối đa 2 câu trước + câu khoét
      const ctx = sents.slice(Math.max(0, i - 2), i + 1);
      const blanked = ctx.map((s, j) => (j === ctx.length - 1 ? s.replace(conj, "＿＿") : s)).join("");
      if (usedBlank.has(blanked)) continue;
      const same = groupOf(conj).filter((c) => c !== conj).sort(() => Math.random() - 0.5);
      const others = ALL.filter((c) => c !== conj && !groupOf(conj).includes(c)).sort(() => Math.random() - 0.5);
      const distract = [...same, ...others].slice(0, 3);
      if (distract.length < 3) continue;
      usedBlank.add(sents[i]);
      usedBlank.add(blanked);
      const choices = [...distract, conj].sort(() => Math.random() - 0.5);
      out.push({
        id: `dc-${out.length + 1}`,
        level: "N1",
        section: "grammar",
        qtype: "choice",
        mondai: "文章の文法",
        stem: `（　）に入れるのに最もよいものを選びなさい。\n${blanked}`,
        choices,
        answer: choices.indexOf(conj),
        explanation_vi: `正解「${conj}」— 文脈の流れから判断する。`,
        tags: ["discourse", "bank:yomitaku", "diff:auto", "gloss:vi"],
        passage: text,
      });
    }
  }
}
fs.writeFileSync("data/seed-n1-discourse.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau 文章の文法 → data/seed-n1-discourse.json`);
