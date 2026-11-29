// Dịch nghĩa EN → VI cho seed bank bằng Qwen3 local (batch 40 gloss/prompt).
// Ra: data/seed-n2-jmdict.json được cập nhật tại chỗ (giữ EN nếu AI lỗi).
// Dùng: node scripts/gloss-vi.mjs
import fs from "node:fs";

const URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen3:4b";
const PATH = "data/seed-n2-jmdict.json";
const arr = JSON.parse(fs.readFileSync(PATH, "utf8"));

const glossOf = (q) => {
  const m = /\(([^()]*)\)\s*$/.exec(q.stem) || /\(([^()]*)\)\s*$/.exec(q.explanation_vi);
  return m ? m[1] : null;
};
const uniq = [...new Set(arr.map(glossOf).filter(Boolean))];
console.log(`gloss can: ${uniq.length}`);

async function batch(items) {
  const prompt = `Dịch mỗi nghĩa tiếng Anh sau sang tiếng Việt ngắn gọn (1-4 từ, không giải thích thêm). Trả về DUY NHẤT một JSON array chuỗi, cùng thứ tự, cùng độ dài.\n${items.map((g, i) => `${i + 1}. ${g}`).join("\n")}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 600000);
  const t0 = Date.now();
  try {
    const r = await fetch(`${URL}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, prompt, stream: false, format: "json", keepalive: "30m" }),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    const { response } = await r.json();
    const out = JSON.parse(response);
    if (!Array.isArray(out) || out.length !== items.length) throw new Error("sai dinh dang");
    console.log(`  (batch ${items.length} gloss, ${Math.round((Date.now() - t0) / 1000)}s)`);
    return out.map((s) => String(s).trim());
  } finally {
    clearTimeout(t);
  }
}

const map = {};
const BATCH = 10;
for (let i = 0; i < uniq.length; i += BATCH) {
  const chunk = uniq.slice(i, i + BATCH);
  try {
    const vi = await batch(chunk);
    chunk.forEach((en, j) => { map[en] = vi[j]; });
    console.log(`dich xong ${Math.min(i + 40, uniq.length)}/${uniq.length}`);
  } catch (e) {
    console.log(`batch ${i} loi (${e.message}) — giu EN`);
  }
}
fs.writeFileSync("data/raw/gloss-vi.json", JSON.stringify(map, null, 1));

let changed = 0;
for (const q of arr) {
  const en = glossOf(q);
  if (en && map[en]) {
    const re = new RegExp(`\\(${en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)\\s*$`);
    q.stem = q.stem.replace(re, `(${map[en]})`);
    q.explanation_vi = q.explanation_vi.replace(re, `(${map[en]})`);
    q.tags = q.tags.filter((t) => t !== "gloss:en");
    changed++;
  }
}
fs.writeFileSync(PATH, JSON.stringify(arr, null, 1) + "\n");
console.log(`cap nhat ${changed}/${arr.length} cau sang VI.`);
