// Dịch explanation tiếng Trung (bank Kumitaku/Yomitaku) sang tiếng Việt bằng Ollama local.
// Map riêng data/raw/gloss-zh-vi.json, chạy lại được (resume). Chưa dịch thì giữ tag gloss:zh.
// Dùng: node scripts/translate-zh-vi.mjs [--apply] [--limit N]
//   Env: OLLAMA_URL (mặc định http://localhost:11434), OLLAMA_MODEL (mặc định qwen3:4b)
import fs from "node:fs";

const MAP_PATH = "data/raw/gloss-zh-vi.json";
const TARGETS = ["data/seed-n1-grammar.json", "data/seed-n1-reading.json"];

export async function translateBatch(chunk, { url, model, timeoutMs = 120000 }) {
  const prompt =
    `Translate each Chinese explanation below into natural Vietnamese. Keep Japanese example sentences as-is. Return ONLY a JSON array of strings, same order, same length.\n` +
    chunk.map((g, i) => `${i + 1}. ${g}`).join("\n");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${url}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, think: false, options: { temperature: 0 } }),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    const { response } = await r.json();
    const txt = String(response || "").trim();
    const a = txt.indexOf("["), b = txt.lastIndexOf("]");
    if (a < 0 || b <= a) throw new Error("khong thay JSON array: " + txt.slice(0, 120));
    const out = JSON.parse(txt.slice(a, b + 1));
    if (!Array.isArray(out) || out.length !== chunk.length) throw new Error("sai do dai");
    return out.map((s) => String(s).trim());
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const isMain = (process.argv[1] || "").replace(/\\/g, "/").endsWith("scripts/translate-zh-vi.mjs");
if (isMain) {
  const URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
  const MODEL = process.env.OLLAMA_MODEL ?? "qwen3:4b";
  const APPLY = process.argv.includes("--apply");
  const LIM_I = process.argv.indexOf("--limit");
  const LIMIT = LIM_I >= 0 ? Number(process.argv[LIM_I + 1]) : Infinity;

  let map = {};
  try { map = JSON.parse(fs.readFileSync(MAP_PATH, "utf8")); } catch { map = {}; }

  const need = new Set();
  for (const f of TARGETS) {
    let arr;
    try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    for (const q of arr) {
      if (Array.isArray(q.tags) && q.tags.includes("gloss:zh") && q.explanation_vi && !map[q.explanation_vi]) {
        need.add(q.explanation_vi);
      }
    }
  }
  let items = [...need];
  console.log(`can dich: ${items.length} (da co map: ${Object.keys(map).length})`);
  if (LIMIT < items.length) { items = items.slice(0, LIMIT); console.log(`gioi han chay nay: ${items.length}`); }

  const BATCH = 20;
  let done = 0;
  for (let i = 0; i < items.length; i += BATCH) {
    const chunk = items.slice(i, i + BATCH);
    const vi = await translateBatch(chunk, { url: URL, model: MODEL });
    if (!vi) { console.log(`  batch ${i} loi (ollama offline?) — bo qua, chay lai sau`); continue; }
    chunk.forEach((zh, j) => { if (vi[j] && vi[j] !== zh) map[zh] = vi[j]; });
    done += chunk.length;
    fs.writeFileSync(MAP_PATH, JSON.stringify(map, null, 1) + "\n");
    console.log(`tien trinh: ${done}/${items.length} (map: ${Object.keys(map).length})`);
  }
  console.log(`xong dich. map hien co ${Object.keys(map).length} muc.`);

  if (APPLY) {
    for (const f of TARGETS) {
      let arr;
      try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
      let changed = 0;
      for (const q of arr) {
        if (map[q.explanation_vi]) {
          q.explanation_vi = map[q.explanation_vi];
          q.tags = (q.tags || []).map((t) => (t === "gloss:zh" ? "gloss:vi" : t));
          changed++;
        }
      }
      fs.writeFileSync(f, JSON.stringify(arr, null, 1) + "\n");
      console.log(`${f}: doi ${changed} cho + tag vi`);
    }
  }
}
