import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { normalizeNickname, validateNickname, validatePassword, hashPassword, verifyPassword, rankEntries } from "./lib/leaderboard.js";

// Lọc seed lúc boot: câu thiếu passage/transcript hoặc sai shape bị loại + log,
// không để lọt vào phòng thi (phòng thủ cho seed sửa tay ngoài pipeline import).
const { cleanPool } = await import("./lib/seed-pool.ts");
function clean(arr, name) {
  const r = cleanPool(arr);
  if (r.dropped) console.error(`seed ${name}: loai ${r.dropped} cau khong chuan`);
  arr.length = 0;
  arr.push(...r.valid);
  return arr;
}

const seed = JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8"));
let readingSeed = [];
try { readingSeed = JSON.parse(fs.readFileSync("data/seed-n1-reading.json", "utf8")); } catch { readingSeed = []; }
// Bank đọc dài N1 (đoạn cỡ A4: 長文 ~1000字, 主張 ~700, 中文 ~550): thiếu file thì thôi.
try { readingSeed = [...readingSeed, ...JSON.parse(fs.readFileSync("data/seed-n1-reading-long.json", "utf8"))]; } catch { /* chưa có bank đọc dài N1 */ }
let listeningSeed = [];
try { listeningSeed = JSON.parse(fs.readFileSync("data/seed-n1-listening.json", "utf8")); } catch { listeningSeed = []; }
// Nghe M3/M5 (概要理解 10 + 統合理解 8): file riêng, chưa gộp vào phase1.
let lm5Seed = [];
try { lm5Seed = JSON.parse(fs.readFileSync("data/seed-n1-lm5.json", "utf8")); } catch { lm5Seed = []; }
clean(seed, "phase1"); clean(readingSeed, "reading"); clean(listeningSeed, "listening"); clean(lm5Seed, "lm5");
const bankN1ById = new Map();
for (const q of [...seed, ...readingSeed, ...listeningSeed, ...lm5Seed]) {
  if (q && q.id && !bankN1ById.has(q.id)) bankN1ById.set(q.id, q);
}
const bankN1 = [...bankN1ById.values()];
const vocabPool = [...seed.filter((q) => q.section === "vocab")];
// Bank N2 (phòng riêng): phase1 + đọc/nghe/gen như pipeline N2 cũ.
const seedN2 = JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"));
let readingN2 = [], listeningN2 = [], genN2 = [], genGrammarN2 = [];
try { readingN2 = JSON.parse(fs.readFileSync("data/seed-n2-reading.json", "utf8")); } catch { readingN2 = []; }
try { listeningN2 = JSON.parse(fs.readFileSync("data/seed-n2-listening.json", "utf8")); } catch { listeningN2 = []; }
// Bank đọc dài N2 (đoạn cỡ A4: 中文 400-600字, 長文 600-700字): thiếu file thì thôi.
try { readingN2 = [...readingN2, ...JSON.parse(fs.readFileSync("data/seed-n2-reading-long.json", "utf8"))]; } catch { /* chưa có bank đọc dài */ }
try {
  genN2 = JSON.parse(fs.readFileSync("data/seed-n2-gen.json", "utf8"))
    .filter((q) => q && typeof q.id === "string" && Array.isArray(q.choices) && q.choices.length === 4
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 && (q.section === "vocab" || q.section === "grammar"));
} catch { genN2 = []; }
try {
  genGrammarN2 = JSON.parse(fs.readFileSync("data/seed-n2-gen-grammar.json", "utf8"))
    .filter((q) => q && typeof q.id === "string" && Array.isArray(q.choices) && q.choices.length === 4
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 && q.section === "grammar");
} catch { genGrammarN2 = []; }
// Bank sắp xếp khó N2 (bẫy ngữ pháp: ばかりか・ばほど・つつある・連体修飾・授受・使役…).
let orderHardN2 = [];
try {
  orderHardN2 = JSON.parse(fs.readFileSync("data/seed-n2-order-hard.json", "utf8"))
    .filter((q) => q && typeof q.id === "string" && Array.isArray(q.choices) && q.choices.length === 4
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 && q.section === "grammar" && Array.isArray(q.order));
} catch { orderHardN2 = []; }
clean(seedN2, "n2-phase1"); clean(readingN2, "n2-reading"); clean(listeningN2, "n2-listening");
clean(genN2, "n2-gen"); clean(genGrammarN2, "n2-gen-grammar"); clean(orderHardN2, "n2-order-hard");
// Lộ trình lớp N1: sai shape → log + rỗng (không crash server).
let curriculum = [];
try {
  const { loadCurriculum } = await import("./lib/curriculum.ts");
  curriculum = loadCurriculum("data/curriculum-n1.json");
} catch (e) { console.error("curriculum:", e.message); curriculum = []; }
const vocabPoolN2 = [...seedN2.filter((q) => q.section === "vocab"), ...genN2.filter((q) => q.section === "vocab")];
const grammarPoolN2 = [...seedN2.filter((q) => q.section === "grammar"), ...genGrammarN2.filter((q) => q.section === "grammar"), ...orderHardN2];
const grammarPool = [...seed.filter((q) => q.section === "grammar")];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };

let _pool = null;
function db() {
  if (_pool) return _pool;
  if (!process.env.DATABASE_URL) return null;
  _pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  _pool.on("error", () => { _pool = null; });
  return _pool;
}
let _migrated = false;
async function migrate(pool) {
  if (_migrated) return; _migrated = true;
  // Mỗi câu riêng try/catch: 1 alter cũ lỗi không được chặn các alter sau.
  const stmts = [
    "alter table users add column if not exists nickname text",
    "alter table users add column if not exists nickname_norm text",
    "update users set nickname = username where nickname is null",
    "update users set nickname_norm = username_norm where nickname_norm is null",
    "do $$ begin alter table users add constraint users_nickname_norm_unique unique (nickname_norm); exception when duplicate_object then null; end $$",
    "alter table scores add column if not exists level text not null default 'n2'",
    "create index if not exists scores_mode_level_score_idx on scores(mode, level, score desc)",
    "create table if not exists class_progress (user_id uuid references users(id), lesson_id text not null, status text not null default 'open', hw_score int not null default 0, hw_total int not null default 0, weak_tags text[] not null default '{}', updated_at timestamptz not null default now(), primary key (user_id, lesson_id))",
    "create table if not exists class_chat (id uuid primary key default gen_random_uuid(), user_id uuid references users(id), lesson_id text not null, role text not null, content text not null, created_at timestamptz not null default now())",
    "create index if not exists class_chat_user_lesson_idx on class_chat(user_id, lesson_id, created_at desc)",
  ];
  for (const s of stmts) {
    try { await pool.query(s); }
    catch (e) { console.error("migrate:", e.message); }
  }
}
const needDb = async (res) => {
  const p = db();
  if (!p) {
    res.writeHead(503, { "content-type": "application/json" });
    res.end(JSON.stringify({ error_vi: "Database chưa bật, báo admin nhé." }));
    return null;
  }
  try { await p.query("select 1"); await migrate(p); return p; }
  catch {
    res.writeHead(503, { "content-type": "application/json" });
    res.end(JSON.stringify({ error_vi: "Không nối được database, báo admin nhé." }));
    return null;
  }
};
const send = (res, code, obj) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
};
// Query param số trong [0,1] (dùng cho repeatP/hard): thiếu/sai → mặc định.
function numParam(url, k, dflt) {
  const v = url.searchParams.get(k);
  if (v === null || v === "" || Number.isNaN(Number(v))) return dflt;
  return Math.min(Math.max(Number(v), 0), 1);
}
function readBody(req, limit = 10 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on("data", (c) => { n += c.length; if (n > limit) { reject(new Error("too big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
      catch { reject(new Error("bad json")); }
    });
    req.on("error", reject);
  });
}
const isInt = (v) => Number.isInteger(v) && v >= 0;

async function tokenUser(pool, token) {
  if (!token) return null;
  const r = await pool.query("select user_id from sessions where token = $1", [token]);
  return r.rows[0]?.user_id || null;
}

async function boardData(pool, mode, level, limit, token) {
  const r = await pool.query(
    `select s.score, s.total, s.duration_sec, s.created_at, s.user_id, u.username, u.nickname
     from scores s join users u on u.id = s.user_id
     where s.mode = $1 and s.level = $2 order by s.score desc, s.duration_sec asc, s.created_at asc limit 200`, [mode, level]);
  const userId = token ? await tokenUser(pool, token) : null;
  const ranked = rankEntries(r.rows.map((x) => ({
    user: x.nickname || x.username, user_id: x.user_id,
    score: x.score, total: x.total, duration_sec: x.duration_sec,
    created_at: new Date(x.created_at).toISOString(),
  })));
  const top = ranked.slice(0, limit).map(({ user_id, ...rest }) => rest);
  const myRank = userId ? (ranked.findIndex((x) => x.user_id === userId) + 1 || null) : null;
  return { top, myRank };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://x");
  try {
    if (url.pathname === "/health") { send(res, 200, { ok: true }); return; }
    if (url.pathname === "/api/seed") {
      send(res, 200, { total: seed.length, vocab: seed.filter((q) => q.section === "vocab").length, grammar: seed.filter((q) => q.section === "grammar").length });
      return;
    }
    if (url.pathname === "/api/exam" && req.method !== "POST") {
      // Phòng thi FULL-FORMAT N1 (mirror lib/exam.ts N1_FULL):
      // S1 70 câu/110' (từ vựng 25 + ngữ pháp 20 + đọc 25),
      // S2 34 câu nghe/60'. Mỗi khối cắt ở mức min(structure, có sẵn).
      const skip = new Set((url.searchParams.get("exclude") || "").split(",").filter(Boolean));
      // repeatP: câu đã gặp quay lại với xác suất này (mặc định 0.05 = 5%).
      // repeatP=0 → loại cứng như cũ; càng lớn càng dễ gặp lại câu cũ.
      const repeatP = numParam(url, "repeatP", 0.05);
      // Đề chuẩn N1 theo mondai (lib/exam.ts N1_*): vocab 25 (6/7/6/6), grammar 20
      // (10/5/5), reading 25 (4/8/4/3/4/2), listening 34 (5/6/5/14/4). S1 70 câu/110', S2 34 câu/60'.
      // level=n2: đề N2 chuẩn N2_FULL (30/21/24/32, S1 105' S2 50').
      const level = url.searchParams.get("level") === "n2" ? "n2" : "n1";
      const { buildN1Paper, buildFullPaper, N2_FULL } = await import("./lib/exam.ts");
      // Phòng thi full-format (answers = number[]) chưa ôm câu sắp xếp
      // (order cần dãy bấm) — để dành vòng sau; luyện + thi thử đã có.
      const baseN1 = [...vocabPool, ...grammarPool.filter((q) => q.qtype !== "order"), ...readingSeed, ...listeningSeed, ...lm5Seed];
      const baseN2 = [...vocabPoolN2, ...grammarPoolN2.filter((q) => q.qtype !== "order"), ...readingN2, ...listeningN2];
      const hardRatio = numParam(url, "hard", 0.3);
      const paper = level === "n2"
        ? buildFullPaper(baseN2, N2_FULL, skip, repeatP, hardRatio)
        : buildN1Paper(baseN1, skip, repeatP, hardRatio); // seen chỉ giảm trọng số, không loại
      const labels = level === "n2"
        ? ["Phần 1 · Ngôn ngữ + Đọc hiểu (105 phút)", "Phần 2 · Nghe hiểu (50 phút)"]
        : ["Phần 1 · Ngôn ngữ + Đọc hiểu (110 phút)", "Phần 2 · Nghe hiểu (60 phút)"];
      send(res, 200, {
        sections: [
          { key: "s1", label: labels[0], durationSec: paper.sections[0].durationSec, questions: paper.sections[0].questions },
          { key: "s2", label: labels[1], durationSec: paper.sections[1].durationSec, questions: paper.sections[1].questions },
        ],
        parts: paper.parts,
        coverage: paper.coverage,
      });
      return;
    }
    if (url.pathname === "/api/quiz" && req.method !== "POST") {
      const section = url.searchParams.get("section") || "all";
      const n = Math.min(Number(url.searchParams.get("n")) || 10, 50);
      const skip = new Set((url.searchParams.get("exclude") || "").split(",").filter(Boolean));
      // mode=n1 (mặc định): chỉ mondai chuẩn N1 — loại 表記 (di sản N2),
      // 聞き取り (nghe generic). mode=all: luyện thêm toàn bank.
      // level=n2: bank N2 (không lọc mondai — bank N2 gốc vốn không gắn nhãn).
      const mode = url.searchParams.get("mode") || "n1";
      const qLevel = url.searchParams.get("level") === "n2" ? "n2" : "n1";
      const { isN1Mondai } = await import("./lib/exam.ts");
      // Quiz luyện dùng chung toàn bộ bank với thi (gốc + sinh + đọc + nghe).
      const quizBaseN1 = [...seed, ...readingSeed, ...listeningSeed, ...lm5Seed];
      const quizBaseN2 = [...seedN2, ...genN2, ...genGrammarN2, ...orderHardN2, ...readingN2, ...listeningN2];
      const quizBase = qLevel === "n2" ? quizBaseN2 : quizBaseN1;
      const scoped = (qLevel === "n2" || mode === "all") ? quizBase : quizBase.filter((q) => isN1Mondai(q.section, q.mondai));
      const pool = section === "all" ? scoped : scoped.filter((q) => q.section === section);
      const repeatP = numParam(url, "repeatP", 0.05);
      const hardRatio = numParam(url, "hard", 0.3);
      const { pickMixed, pickQuiz } = await import("./lib/quiz.ts");
      const arr = section === "all"
        ? pickMixed(pool, n, skip, repeatP, hardRatio) // chia đều 4 kỹ năng, không rút ngẫu nhiên thuần
        : pickQuiz(pool, section, n, skip, repeatP, hardRatio);
      send(res, 200, arr);
      return;
    }
    if ((url.pathname === "/api/users" || url.pathname === "/api/register") && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const nv = validateNickname(body.username ?? body.nickname), pv = validatePassword(body.password ?? body.pin);
      if (!nv.ok) { send(res, 400, { error_vi: nv.error_vi }); return; }
      if (!pv.ok) { send(res, 400, { error_vi: pv.error_vi }); return; }
      const wantNick = String(body.nickname ?? "").trim();
      if (wantNick) {
        const nn0 = validateNickname(wantNick);
        if (!nn0.ok) { send(res, 400, { error_vi: "Nickname 2–20 ký tự, chỉ gồm chữ, số, cách, gạch dưới, gạch ngang." }); return; }
      }
      const uname = nv.value, unorm = normalizeNickname(nv.value);
      const pwHash = await hashPassword(pv.value);
      let userId = null, finalNick = null;
      for (let attempt = 0; attempt < 10 && !userId; attempt++) {
        const cand = wantNick || (attempt === 0 ? uname : `${uname}_${attempt + 1}`);
        try {
          const ins = await pool.query(
            "insert into users(username, username_norm, nickname, nickname_norm, pw_hash) values($1,$2,$3,$4,$5) returning id",
            [uname, unorm, cand, normalizeNickname(cand), pwHash]);
          userId = ins.rows[0].id; finalNick = cand;
        } catch (e) {
          if (e.code !== "23505") throw e;
          if ((e.constraint || "").includes("nickname")) {
            if (wantNick) { send(res, 409, { error_vi: "Nickname này có người dùng rồi, chọn tên khác." }); return; }
            continue; // nickname mặc định bị trùng → thử tên khác
          }
          send(res, 409, { error_vi: "Tên đăng nhập này có người dùng rồi, chọn tên khác." }); return;
        }
      }
      if (!userId) { send(res, 409, { error_vi: "Nickname này có người dùng rồi, chọn tên khác." }); return; }
      const ses = await pool.query("insert into sessions(user_id) values($1) returning token", [userId]);
      send(res, 201, { token: ses.rows[0].token, nickname: finalNick });
      return;
    }
    if (url.pathname === "/api/login" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const norm = normalizeNickname(body.username ?? body.nickname);
      const r = await pool.query("select id, username, nickname, pw_hash from users where username_norm = $1", [norm]);
      const u = r.rows[0];
      if (!u || !(await verifyPassword(String(body.password ?? body.pin ?? ""), u.pw_hash))) {
        send(res, 401, { error_vi: "Sai tên hoặc mật khẩu." }); return;
      }
      const ses = await pool.query("insert into sessions(user_id) values($1) returning token", [u.id]);
      send(res, 200, { token: ses.rows[0].token, username: u.username, nickname: u.nickname || u.username });
      return;
    }
    if (url.pathname === "/api/me" && req.method === "GET") {
      const pool = await needDb(res); if (!pool) return;
      const userId = await tokenUser(pool, url.searchParams.get("token") || null);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const r = await pool.query("select username, nickname from users where id = $1", [userId]);
      send(res, 200, { username: r.rows[0].username, nickname: r.rows[0].nickname || r.rows[0].username });
      return;
    }
    if (url.pathname === "/api/profile" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const userId = await tokenUser(pool, body.token);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const nn = validateNickname(String(body.nickname ?? "").trim());
      if (!nn.ok) { send(res, 400, { error_vi: "Nickname 2–20 ký tự, chỉ gồm chữ, số, cách, gạch dưới, gạch ngang." }); return; }
      try {
        await pool.query("update users set nickname = $1, nickname_norm = $2 where id = $3",
          [nn.value, normalizeNickname(nn.value), userId]);
      } catch (e) {
        if (e.code === "23505") { send(res, 409, { error_vi: "Nickname này có người dùng rồi, chọn tên khác." }); return; }
        throw e;
      }
      send(res, 200, { nickname: nn.value });
      return;
    }
    if (url.pathname === "/api/password" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const userId = await tokenUser(pool, body.token);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const r = await pool.query("select pw_hash from users where id = $1", [userId]);
      if (!(await verifyPassword(String(body.current_password ?? ""), r.rows[0].pw_hash))) {
        send(res, 401, { error_vi: "Mật khẩu hiện tại sai." }); return;
      }
      const pv = validatePassword(String(body.new_password ?? ""));
      if (!pv.ok) { send(res, 400, { error_vi: pv.error_vi }); return; }
      await pool.query("update users set pw_hash = $1 where id = $2", [await hashPassword(pv.value), userId]);
      await pool.query("delete from sessions where user_id = $1 and token <> $2", [userId, body.token]);
      send(res, 200, { ok: true });
      return;
    }
    if (url.pathname === "/api/scores" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const userId = await tokenUser(pool, body.token);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      if (!isInt(body.score) || !isInt(body.total) || !isInt(body.duration_sec) || typeof body.client_attempt_id !== "string" || !body.client_attempt_id) {
        send(res, 400, { error_vi: "Điểm gửi lên thiếu, thử nộp lại." }); return;
      }
      const mode = body.mode === "exam" ? "exam" : "mock";
      const level = body.level === "n1" ? "n1" : "n2";
      try {
        await pool.query(
          "insert into scores(user_id, mode, level, score, total, duration_sec, client_attempt_id) values($1,$2,$3,$4,$5,$6,$7)",
          [userId, mode, level, body.score, body.total, body.duration_sec, body.client_attempt_id]);
      } catch (e) {
        if (e.code !== "23505") throw e; // 23505 = nộp đúp, bỏ qua, vẫn trả hạng
      }
      send(res, 200, await boardData(pool, mode, level, 10, body.token));
      return;
    }
    if (url.pathname === "/api/leaderboard" && req.method === "GET") {
      const pool = await needDb(res); if (!pool) return;
      const limit = Math.min(Number(url.searchParams.get("limit")) || 10, 50);
      // BXH chỉ tôn vinh bài thi thật (phòng thi); thi thử luyện tập local, không lên bảng.
      const mode = url.searchParams.get("mode") === "mock" ? "mock" : "exam";
      const level = url.searchParams.get("level") === "n1" ? "n1" : "n2";
      send(res, 200, await boardData(pool, mode, level, limit, url.searchParams.get("token") || null));
      return;
    }
    if (url.pathname === "/api/history" && req.method === "GET") {
      const pool = await needDb(res); if (!pool) return;
      const userId = await tokenUser(pool, url.searchParams.get("token") || null);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const r = await pool.query(
        "select mode, level, score, total, duration_sec, created_at from scores where user_id = $1 order by created_at desc limit 50",
        [userId]);
      send(res, 200, r.rows.map((x) => ({
        mode: x.mode, level: x.level || "n2", score: x.score, total: x.total, duration_sec: x.duration_sec,
        created_at: new Date(x.created_at).toISOString(),
      })));
      return;
    }
    if (url.pathname === "/api/curriculum" && req.method === "GET") {
      const pool = await needDb(res); if (!pool) return;
      const userId = await tokenUser(pool, url.searchParams.get("token") || null);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      let done = new Set();
      try {
        const r = await pool.query("select lesson_id from class_progress where user_id = $1 and status = 'done'", [userId]);
        done = new Set(r.rows.map((x) => x.lesson_id));
      } catch { done = new Set(); }
      send(res, 200, {
        lessons: curriculum.map((l, i) => ({
          id: l.id, index: l.index, title: l.title, section: l.section,
          status: done.has(l.id) ? "done" : (i === 0 || done.has(curriculum[i - 1].id) ? "open" : "locked"),
        })),
      });
      return;
    }
    if (url.pathname === "/api/lesson" && req.method === "GET") {
      const pool = await needDb(res); if (!pool) return;
      const userId = await tokenUser(pool, url.searchParams.get("token") || null);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const { isUnlocked, pickHomework } = await import("./lib/class.ts");
      const lesson = curriculum.find((l) => l.id === url.searchParams.get("id"));
      if (!lesson) { send(res, 404, { error_vi: "Không thấy buổi này." }); return; }
      let done = new Set();
      try {
        const r = await pool.query("select lesson_id from class_progress where user_id = $1 and status = 'done'", [userId]);
        done = new Set(r.rows.map((x) => x.lesson_id));
      } catch { done = new Set(); }
      if (!isUnlocked(done, curriculum, lesson.index)) {
        send(res, 403, { error_vi: "Học xong buổi trước để mở buổi này." }); return;
      }
      let prevRatio = null, seenWeak = [];
      try {
        const r = await pool.query(
          "select hw_score, hw_total, weak_tags from class_progress where user_id = $1 order by updated_at desc limit 1", [userId]);
        if (r.rows[0]) {
          if (r.rows[0].hw_total > 0) prevRatio = r.rows[0].hw_score / r.rows[0].hw_total;
          seenWeak = r.rows[0].weak_tags || [];
        }
      } catch { /* không có tiến độ cũ → học từ đầu */ }
      const homeworkFull = pickHomework(bankN1, lesson.homework, new Set(), seenWeak, prevRatio);
      const homework = homeworkFull.map(({ answer, explanation_vi, ...q }) => q); // ẩn đáp án + giải thích
      const examples = (lesson.example_ids || []).map((id) => bankN1ById.get(id)).filter(Boolean);
      const myRow = await pool.query("select status, hw_score, hw_total from class_progress where user_id = $1 and lesson_id = $2", [userId, lesson.id]).catch(() => ({ rows: [] }));
      send(res, 200, {
        lesson, examples, homework,
        status: done.has(lesson.id) ? "done" : "open",
        last_score: myRow.rows[0] || null,
      });
      return;
    }
    if (url.pathname === "/api/lesson/homework" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const userId = await tokenUser(pool, body.token);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const { submitHomework } = await import("./lib/class.ts");
      let done = new Set();
      try {
        const r = await pool.query("select lesson_id from class_progress where user_id = $1 and status = 'done'", [userId]);
        done = new Set(r.rows.map((x) => x.lesson_id));
      } catch { done = new Set(); }
      const g = submitHomework(bankN1, curriculum, done, body.lesson_id, body.question_ids, body.answers);
      if (g.status !== 200) { send(res, g.status, g.body); return; }
      const lesson = curriculum.find((l) => l.id === body.lesson_id);
      const weak = g.body.weak;
      try {
        const cur = await pool.query("select weak_tags from class_progress where user_id = $1 and lesson_id = $2", [userId, lesson.id]);
        const merged = [...new Set([...(cur.rows[0]?.weak_tags || []), ...weak])].slice(0, 20);
        await pool.query(
          `insert into class_progress(user_id, lesson_id, status, hw_score, hw_total, weak_tags, updated_at)
           values($1,$2,'done',$3,$4,$5,now())
           on conflict (user_id, lesson_id) do update set status='done', hw_score=$3, hw_total=$4, weak_tags=$5, updated_at=now()`,
          [userId, lesson.id, g.body.score, g.body.total, merged]);
      } catch { send(res, 503, { error_vi: "Không lưu được bài, thử nộp lại." }); return; }
      // Mảng đáp án/giải thích cùng độ dài + cùng thứ tự với question_ids client gửi
      // (id lạ → null giữ chỗ, frontend không lệch).
      const byId = bankN1ById;
      send(res, 200, { score: g.body.score, total: g.body.total, perQuestion: g.body.perQuestion, weak_tags: weak, unlocked_next: true,
        answers: body.question_ids.map((id) => byId.get(String(id))?.answer ?? null),
        explanations: body.question_ids.map((id) => byId.get(String(id))?.explanation_vi ?? null) });
      return;
    }
    if (url.pathname === "/api/lesson/chat" && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      const userId = await tokenUser(pool, body.token);
      if (!userId) { send(res, 401, { error_vi: "Phiên hết hạn, đăng nhập lại." }); return; }
      const { isUnlocked, buildChatContext } = await import("./lib/class.ts");
      const { chatLesson } = await import("./lib/ai.ts");
      const lesson = curriculum.find((l) => l.id === body.lesson_id);
      if (!lesson) { send(res, 404, { error_vi: "Không thấy buổi này." }); return; }
      const msg = typeof body.message === "string" ? body.message.trim() : "";
      if (!msg || msg.length > 2000) {
        send(res, 400, { error_vi: msg ? "Tin nhắn quá dài (tối đa 2000 ký tự)." : "Chưa nhập câu hỏi." }); return;
      }
      let done = new Set();
      try {
        const r = await pool.query("select lesson_id from class_progress where user_id = $1 and status = 'done'", [userId]);
        done = new Set(r.rows.map((x) => x.lesson_id));
      } catch { done = new Set(); }
      if (!isUnlocked(done, curriculum, lesson.index)) {
        send(res, 403, { error_vi: "Học xong buổi trước để mở buổi này." }); return;
      }
      try {
        const c = await pool.query(
          "select count(*)::int as n from class_chat where user_id = $1 and role = 'user' and created_at > now() - interval '1 day'", [userId]);
        if (c.rows[0].n >= 30) { send(res, 429, { error_vi: "Hôm nay bạn hỏi nhiều rồi, mai hỏi tiếp nhé." }); return; }
      } catch { /* đếm lỗi thì cho qua, không chặn học */ }
      let weak = [], recent = [];
      try {
        const w = await pool.query("select weak_tags from class_progress where user_id = $1 order by updated_at desc limit 1", [userId]);
        weak = w.rows[0]?.weak_tags || [];
        const h = await pool.query(
          "select role, content from class_chat where user_id = $1 and lesson_id = $2 order by created_at desc limit 10", [userId, lesson.id]);
        recent = h.rows.reverse();
      } catch { /* ngữ cảnh thiếu thì chat chay */ }
      const ans = await chatLesson(buildChatContext(lesson, weak, recent), msg);
      try {
        await pool.query("insert into class_chat(user_id, lesson_id, role, content) values($1,$2,'user',$3)", [userId, lesson.id, msg]);
        await pool.query("insert into class_chat(user_id, lesson_id, role, content) values($1,$2,'ai',$3)", [userId, lesson.id, ans.text]);
      } catch { /* lưu lịch sử lỗi thì vẫn trả lời */ }
      send(res, 200, ans);
      return;
    }
    if (url.pathname === "/api/audio" && req.method === "POST") {
      const body = await readBody(req);
      try {
        const { synthesizeDialogue, synthesizeAuto } = await import("./lib/audio.ts");
        if (Array.isArray(body.turns)) {
          const turns = body.turns.filter((t) => t && typeof t.text === "string" && t.text.trim())
            .map((t) => ({
              speaker: String(t.speaker ?? "A"),
              text: t.text.trim(),
              ...(typeof t.mood === "string" ? { mood: t.mood } : {}),
              ...(typeof t.age === "string" ? { age: t.age } : {}),
              ...(Number.isInteger(t.speakerId) ? { speakerId: t.speakerId } : {}),
            }));
          if (!turns.length) { send(res, 400, { error_vi: "Hội thoại trống, không tạo được audio." }); return; }
          send(res, 200, { audio_url: await synthesizeDialogue(turns) });
          return;
        }
        if (typeof body.transcript === "string" && body.transcript.trim()) {
          // Tự tách giọng男/女 nếu transcript có marker hội thoại
          send(res, 200, { audio_url: await synthesizeAuto(body.transcript.trim()) });
          return;
        }
        send(res, 400, { error_vi: "Thiếu transcript hoặc turns." });
      } catch {
        send(res, 503, { error_vi: "Chưa tạo được audio, thử lại sau." });
      }
      return;
    }
    if (url.pathname.startsWith("/audio/") && req.method === "GET") {
      try {
        const { audioFilePath } = await import("./lib/storage.ts");
        const fp = audioFilePath(url.pathname);
        if (!fs.existsSync(fp)) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
        res.writeHead(200, { "content-type": "audio/mpeg" });
        fs.createReadStream(fp).pipe(res);
      } catch {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
      }
      return;
    }
    if ((url.pathname === "/api/admin/reset-pin" || url.pathname === "/api/admin/reset-password") && req.method === "POST") {
      const pool = await needDb(res); if (!pool) return;
      const body = await readBody(req);
      if (!process.env.ADMIN_CODE || body.admin_code !== process.env.ADMIN_CODE) {
        send(res, 403, { error_vi: "Mã admin sai." }); return;
      }
      const pv = validatePassword(body.new_password ?? body.new_pin);
      if (!pv.ok) { send(res, 400, { error_vi: pv.error_vi }); return; }
      const norm = normalizeNickname(body.username ?? body.nickname);
      const upd = await pool.query("update users set pw_hash = $1 where username_norm = $2",
        [await hashPassword(pv.value), norm]);
      if (!upd.rowCount) { send(res, 404, { error_vi: "Không thấy tên này." }); return; }
      await pool.query("delete from sessions where user_id = (select id from users where username_norm = $1)", [norm]);
      send(res, 200, { ok: true });
      return;
    }
  } catch (e) {
    send(res, 500, { error_vi: "Máy chủ lỗi, thử lại sau." });
    return;
  }
  let file = url.pathname === "/" ? "/index.html" : url.pathname;
  const fp = path.join("public", file);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
    return;
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () => console.log(`n2-app listening on ${port}`));
