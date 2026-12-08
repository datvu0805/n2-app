// Dịch nghĩa tiếng Anh trong ngoặc (stem + explanation_vi) sang tiếng Việt
// qua Google Translate (endpoint công khai, không key). Dữ liệu gửi đi chỉ là
// nghĩa từ điển + câu ví dụ công khai, không có thông tin cá nhân.
// Lưu map dần vào data/raw/gloss-vi.json (chạy lại resume được).
// Dùng: node scripts/translate-vi-online.mjs [--apply] [--limit N]
import fs from "node:fs";

const MAP_PATH = "data/raw/gloss-vi.json";
const TARGETS = [
  "data/seed-n1-phase1.json",
  "data/seed-n2-phase1.json",
  "data/seed-n2-hard.json",
  "data/seed-n1-hard.json",
  "data/seed-n2-jmdict.json",
  "data/seed-n1-jmdict.json",
  "data/seed-n2-order.json",
  "data/seed-n1-order.json",
];
// Cụm chứa tiếng Nhật (kana/kanji, vd trợ từ (は)) thì không dịch — giữ nguyên.
const APPLY = process.argv.includes("--apply");
const LIM_I = process.argv.indexOf("--limit");
const LIMIT = LIM_I >= 0 ? Number(process.argv[LIM_I + 1]) : Infinity;
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY ?? 5));

// Mọi cụm (...) trong chuỗi (kể cả giữa câu, vd "... (EN) — coi chừng ...").
// Chỉ lấy cụm trong cùng (không chứa ngoặc khác) để dịch chắc ăn.
function allGroups(s) {
  const out = [];
  const re = /\(([^()]*)\)/g;
  let m;
  while ((m = re.exec(String(s || "")))) out.push(m[1]);
  return out;
}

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
const hasViet = (s) =>
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s || "");
const hasJa = (s) => /[぀-ヿ一-鿿]/.test(s || "");
// Cụm ngoặc NGOÀI CÙNG (chịu lồng nhau) — để vét lớp vỏ sau khi lớp trong đã dịch.
// vd "(drunk person / (a) drunk)" → round 1 dịch "(a)", round 2 phải bắt được cả vỏ.
function outerGroups(s) {
  const str = String(s || "");
  const out = [];
  let i = 0;
  while (i < str.length) {
    if (str[i] === "(") {
      let depth = 0, j = i;
      while (j < str.length) {
        if (str[j] === "(") depth++;
        else if (str[j] === ")") { depth--; if (depth === 0) break; }
        j++;
      }
      if (j < str.length) out.push(str.slice(i + 1, j));
      i = j + 1;
    } else i++;
  }
  return out;
}
// Chuẩn hóa khoảng trắng (bank cũ căn lề bằng nhiều space, vd "(correction    / remedy)")
// để key map khớp. Chỉ gộp space/tab thường, giữ nguyên xuống dòng.
const normWs = (s) => String(s || "").replace(/[ \t]{2,}/g, " ");
// Câu ví dụ tiếng Anh đứng trần (không ngoặc, vd "= 手紙をもらった。 — I got a letter.").
// Chỉ lấy cụm ASCII dài có khoảng trắng (câu), bỏ qua romaji读音 ngắn.
const bareRe = /[A-Za-z][A-Za-z0-9\s'\-,;:.!?/$%\"-]{9,}/g;
function bareGroups(s) {
  // Ngoặc -> ký tự \x00 (không phải chữ/cách) để cụm trần không bao giờ
  // "nhảy qua" ngoặc mà nối chữ hai bên (vd "Edo (...) / Yedo" không tạo "Edo / Yedo").
  const str = String(s || "").replace(/\([^()]*\)/g, (m) => "\0".repeat(m.length));
  const out = [];
  for (const m of str.matchAll(bareRe)) {
    const t = m[0].trim();
    if (!t.includes(" ") || hasViet(t) || hasJa(t)) continue;
    const prev = m.index > 0 ? str[m.index - 1] : " ";
    const next = str[m.index + m[0].length] || " ";
    if (/[\p{L}]/u.test(prev) || /[\p{L}]/u.test(next)) continue;
    out.push(t);
  }
  return out;
}

let map = {};
try { map = JSON.parse(fs.readFileSync(MAP_PATH, "utf8")); } catch { map = {}; }

const need = new Set();
for (const f of TARGETS) {
  let arr;
  try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
  for (const q of arr) {
    for (const s of [q.stem, q.explanation_vi]) {
      // 1. cụm cuối câu (chịu ngoặc lồng) 2. mọi cụm trong cùng còn lại (vd giữa câu "... (EN) — ...")
      const t = trail(s || "");
      const groups = t !== null ? [t] : [];
      for (const g of allGroups(s)) if (g !== t) groups.push(g);
      for (const g of groups) {
        const gk = normWs(g).trim();
        if (gk && !hasViet(gk) && !hasJa(gk) && !map[gk]) need.add(gk);
      }
      // Lớp vỏ ngoặc ngoài (có thể đã lẫn Việt do round trước) — chỉ lấy khi còn chữ Anh.
      for (const g of outerGroups(s)) {
        const gk = normWs(g).trim();
        if (gk && /[A-Za-z]{3,}/.test(gk) && !map[gk]) need.add(gk);
      }
      for (const b of bareGroups(s)) {
        const bk = normWs(b).trim();
        if (bk && !map[bk]) need.add(bk);
      }
    }
  }
}
let items = [...need];
console.log(`can dich: ${items.length} (da co map: ${Object.keys(map).size || Object.keys(map).length})`);
if (process.env.LIST_NEED) {
  fs.writeFileSync("data/raw/need-list.json", JSON.stringify(items, null, 1) + "\n");
  console.log("da ghi need-list.json");
  process.exit(0);
}
if (LIMIT < items.length) { items = items.slice(0, LIMIT); console.log(`gioi han chay nay: ${items.length}`); }

async function translate(en, attempt = 1) {
  const u = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=" + encodeURIComponent(en);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const r = await fetch(u, { signal: ctrl.signal, headers: { "user-agent": "study-n2/1.0" } });
    if (r.status === 429) throw new Error("rate-limit 429");
    if (!r.ok) throw new Error(`http ${r.status}`);
    const j = await r.json();
    const vi = (j[0] || []).map((seg) => seg[0]).join("").trim();
    if (!vi) throw new Error("tra ve rong");
    return vi;
  } finally { clearTimeout(t); }
}

const results = new Array(items.length).fill(null);
let cursor = 0, done = 0, fail = 0;
async function worker() {
  while (cursor < items.length) {
    const i = cursor++;
    const en = items[i];
    let vi = null;
    for (let a = 1; a <= 4 && !vi; a++) {
      try { vi = await translate(en, a); }
      catch (e) {
        console.log(`  retry ${a} [${i}]: ${String(en).slice(0, 50)} (${e.message})`);
        await new Promise((r) => setTimeout(r, a * 2000));
      }
    }
    if (vi && vi !== en) { map[en] = vi; results[i] = vi; }
    else { fail++; }
    done++;
    if (done % 20 === 0 || done === items.length) {
      fs.writeFileSync(MAP_PATH, JSON.stringify(map, null, 1) + "\n");
      console.log(`tien trinh: ${done}/${items.length} (map: ${Object.keys(map).length}, loi: ${fail})`);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
fs.writeFileSync(MAP_PATH, JSON.stringify(map, null, 1) + "\n");
console.log(`xong dich. map: ${Object.keys(map).length} muc, loi: ${fail}.`);

if (APPLY) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const viValues = new Set(Object.values(map).map((s) => String(s)));
  for (const f of TARGETS) {
    let arr;
    try { arr = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    let changed = 0;
    const applyStr = (s) => {
      let out = normWs(String(s || "")), n = 0;
      // Thay mọi cụm (...) đã có trong map (cuối câu trước, giữa câu sau — thay hết mọi chỗ).
      const t = trail(out);
      const tk = t !== null ? normWs(t).trim() : null;
      if (tk !== null && map[tk]) {
        const re = new RegExp(`\\(${esc(t)}\\)\\s*$`);
        if (re.test(out)) { out = out.replace(re, `(${map[tk]})`); n++; }
      }
      // Cụm vỏ ngoài trước (dài trước), rồi mới tới cụm trong — để vét ngoặc lồng.
      const outers = [...new Set(outerGroups(out))].sort((a, b) => b.length - a.length);
      for (const g of outers) {
        const gk = normWs(g).trim();
        if (map[gk] && gk !== tk) {
          const pat = `(${g})`;
          if (out.includes(pat)) { out = out.split(pat).join(`(${map[gk]})`); n++; }
        }
      }
      for (const g of allGroups(out)) {
        const gk = normWs(g).trim();
        if (map[gk] && gk !== tk) { out = out.split(`(${g})`).join(`(${map[gk]})`); n++; }
      }
      // Câu trần tiếng Anh: thay sau cụm ngoặc (ngoặc đã Việt hóa nên không dính lại).
      for (const b of bareGroups(out)) {
        const bk = normWs(b).trim();
        if (map[bk]) { out = out.split(b).join(map[bk]); n++; }
      }
      return [out, n];
    };
    for (const q of arr) {
      for (const k of ["stem", "explanation_vi"]) {
        const [out, n] = applyStr(q[k]);
        if (n) { q[k] = out; changed += n; }
      }
      if (Array.isArray(q.tags) && q.tags.includes("gloss:en")) {
        // Còn cụm EN nào (không dấu, không tiếng Nhật) trong đề + giải thích thì giữ tag, sạch hết mới đổi.
        // Cụm đã Việt hóa nhưng không dấu (vd "chua / axit", "mua/mua") thì nhận diện qua map values.
        const rest = [...allGroups(q.stem), ...allGroups(q.explanation_vi), ...bareGroups(q.stem), ...bareGroups(q.explanation_vi)].concat([trail(q.explanation_vi) || ""]);
        if (!rest.some((g) => g && !hasViet(g) && !hasJa(g) && !viValues.has(g))) q.tags = q.tags.map((t) => (t === "gloss:en" ? "gloss:vi" : t));
      }
    }
    fs.writeFileSync(f, JSON.stringify(arr, null, 1) + "\n");
    console.log(`${f}: doi ${changed} cho + tag vi`);
  }
}
