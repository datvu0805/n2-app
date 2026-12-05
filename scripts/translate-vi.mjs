// Dịch toàn bộ nghĩa tiếng Anh trong ngoặc (stem + explanation_vi) sang tiếng Việt
// bằng Ollama local (qwen3:4b, think:false). Lưu map dần vào data/raw/gloss-vi.json
// để chạy lại được (resume). Sau đó áp map vào các file seed + bank chính.
// Dùng: node scripts/translate-vi.mjs [--apply] [--limit N]
import fs from "node:fs";

const URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen3:4b";
const MAP_PATH = "data/raw/gloss-vi.json";
const TARGETS = [
  "data/seed-n1-phase1.json",
  "data/seed-n1-hard.json",
  "data/seed-n1-jmdict.json",
  "data/seed-n1-order.json",
  "data/seed-n1-grammar.json",
  "data/seed-n1-reading.json",
  "data/seed-n1-listening.json",
];
const APPLY = process.argv.includes("--apply");
const LIM_I = process.argv.indexOf("--limit");
const LIMIT = LIM_I >= 0 ? Number(process.argv[LIM_I + 1]) : Infinity;

function trail(s) {
  // Cụm ngoặc cân bằng ở cuối chuỗi (chịu được ngoặc lồng nhau).
  s = String(s || "");
  if (!/\)\s*$/.test(s)) return null;
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    const c = s[i];
    if (c === ")") depth++;
    else if (c === "(") { depth--; if (depth === 0) return s.slice(i + 1, s.lastIndexOf(")")); }
  }
  return null;
}
const trailRe = { exec: (s) => { const t = trail(s); return t === null ? null : [t, t]; } };
const hasViet = (s) => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s || "");

let map = {};
try { map = JSON.parse(fs.readFileSync(MAP_PATH, "utf8")); } catch { map = {}; }

const need = new Set();
for (const f of TARGETS) {
  let arr;
  try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
  for (const q of arr) {
    for (const s of [q.stem, q.explanation_vi]) {
      const m = trailRe.exec(s || "");
      if (m && !hasViet(m[1]) && !map[m[1]]) need.add(m[1]);
    }
  }
}
let items = [...need];
console.log(`can dich: ${items.length} (da co map: ${Object.keys(map).length})`);
if (LIMIT < items.length) { items = items.slice(0, LIMIT); console.log(`gioi han chay nay: ${items.length}`); }

async function batch(chunk) {
  const prompt =
    `Translate each English gloss below into short Vietnamese (1-5 words for words, natural sentence for sentences). Return ONLY a JSON array of strings, same order, same length.\n` +
    chunk.map((g, i) => `${i + 1}. ${g}`).join("\n");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 300000);
  const t0 = Date.now();
  try {
    const r = await fetch(`${URL}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, prompt, stream: false, think: false, options: { temperature: 0 } }),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    const { response } = await r.json();
    const txt = String(response || "").trim();
    const a = txt.indexOf("["), b = txt.lastIndexOf("]");
    if (a < 0 || b <= a) throw new Error("khong thay JSON array: " + txt.slice(0, 120));
    const out = JSON.parse(txt.slice(a, b + 1));
    if (!Array.isArray(out) || out.length !== chunk.length) throw new Error("sai do dai");
    console.log(`  batch ${chunk.length} xong ${Math.round((Date.now() - t0) / 1000)}s`);
    return out.map((s) => String(s).trim());
  } finally { clearTimeout(t); }
}

const BATCH = 50;
let done = 0;
for (let i = 0; i < items.length; i += BATCH) {
  const chunk = items.slice(i, i + BATCH);
  try {
    const vi = await batch(chunk);
    chunk.forEach((en, j) => { if (vi[j] && vi[j] !== en) map[en] = vi[j]; });
    done += chunk.length;
  } catch (e) {
    console.log(`  batch ${i} loi (${e.message}) — bo qua`);
  }
  fs.writeFileSync(MAP_PATH, JSON.stringify(map, null, 1) + "\n");
  console.log(`tien trinh: ${done}/${items.length} (map: ${Object.keys(map).length})`);
}
console.log(`xong dich. map hien co ${Object.keys(map).length} muc.`);

if (APPLY) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const f of TARGETS) {
    let arr;
    try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    let changed = 0;
    for (const q of arr) {
      for (const k of ["stem", "explanation_vi"]) {
        const m = trailRe.exec(q[k] || "");
        if (m && map[m[1]]) {
          q[k] = q[k].replace(new RegExp(`\\(${esc(m[1])}\\)\\s*$`), `(${map[m[1]]})`);
          changed++;
        }
      }
      if (Array.isArray(q.tags) && q.tags.includes("gloss:en")) {
        const m = trailRe.exec(q.explanation_vi || "");
        if (m && hasViet(m[1])) q.tags = q.tags.map((t) => (t === "gloss:en" ? "gloss:vi" : t));
      }
    }
    fs.writeFileSync(f, JSON.stringify(arr, null, 1) + "\n");
    console.log(`${f}: doi ${changed} cho + tag vi`);
  }
}
