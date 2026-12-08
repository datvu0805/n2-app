const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const xp = () => store.get("xp", { vocab: 0, grammar: 0, streak: 0, best: 0 });
function renderXp() {
  const v = xp();
  $("#xpV").textContent = v.vocab; $("#xpG").textContent = v.grammar; $("#streak").textContent = v.streak;
  const total = v.vocab + v.grammar;
  $("#levelFill").style.width = Math.min(100, (total % 200) / 2) + "%";
}
const award = (ok, streak) => ok ? 10 + Math.min(streak, 5) * 2 : 0;
const buzz = (ok) => { try { navigator.vibrate && navigator.vibrate(ok ? 20 : [60, 40, 60]); } catch {} };
function xpFloat(text) {
  const el = document.createElement("div");
  el.className = "xp-pop"; el.textContent = text;
  $("#xpFloat").appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

// Tabs (bottom nav, one-thumb)
const TABS = ["user", "luyen", "mock", "exam", "lop", "lesson", "board", "srs", "profile"];
function showTab(t) {
  $$(".bottomnav button").forEach((x) => x.classList.toggle("active", x.dataset.tab === t));
  TABS.forEach((k) => { const el = $("#tab-" + k); if (el) el.hidden = k !== t; });
  if (t === "srs") renderProgress();
  if (t === "board") renderBoard();
  if (t === "lop") renderLop();
}
$$(".bottomnav button").forEach((b) => b.onclick = () => {
  stopTimer();
  if (!myToken()) { showTab("user"); return; }
  showTab(b.dataset.tab);
});

// Section picker
let section = "all";
const quizModeBySeg = Object.assign({ modeSeg: "n1", modeSegMock: "n1" }, store.get("n2_mode", {}));
// Độ khó + phòng thi (N1/N2) theo từng tab, nhớ lựa chọn
const hardBySeg = Object.assign({ hardSeg: "0.3", hardSegMock: "0.3", hardSegExam: "0.3" }, store.get("n2_hard", {}));
const levelBySeg = Object.assign({ levelSeg: "n2", levelSegMock: "n2", levelSegExam: "n2", levelSegBoard: "n2" }, store.get("n2_level", {}));
const LEVEL_LABEL = { n1: "N1", n2: "N2" };
$$(".seg button").forEach((b) => b.onclick = () => {
  if (b.dataset.hard) {
    const seg = b.closest(".seg");
    seg.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    if (seg.id && seg.id in hardBySeg) { hardBySeg[seg.id] = b.dataset.hard; store.set("n2_hard", hardBySeg); }
    // tab Luyện: nút preset đồng bộ thanh trượt %
    if (seg.id === "hardSeg") syncHardSlider(b.dataset.hard);
    return;
  }
  if (b.dataset.level) {
    const seg = b.closest(".seg");
    seg.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    if (seg.id && seg.id in levelBySeg) { levelBySeg[seg.id] = b.dataset.level; store.set("n2_level", levelBySeg); }
    if (seg.id === "levelSegExam") renderExamRules();
    return;
  }
  if (b.dataset.mode) {
    const seg = b.closest(".seg");
    seg.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    if (seg.id && seg.id in quizModeBySeg) { quizModeBySeg[seg.id] = b.dataset.mode; store.set("n2_mode", quizModeBySeg); }
    return;
  }
  $$(".seg button").forEach((x) => x.classList.remove("on"));
  b.classList.add("on"); section = b.dataset.sec;
});

const hardRange = $("#hardRange"), hardVal = $("#hardVal");
function syncHardSlider(ratio) {
  const pct = Math.round(Number(ratio) * 100);
  if (hardRange) hardRange.value = pct;
  if (hardVal) hardVal.textContent = pct + "%";
}
if (hardRange) hardRange.oninput = () => {
  const pct = Number(hardRange.value);
  hardBySeg.hardSeg = String(pct / 100);
  store.set("n2_hard", hardBySeg);
  if (hardVal) hardVal.textContent = pct + "%";
  // khớp preset nào thì sáng nút đó, không thì bỏ sáng hết (= tùy chỉnh)
  $$("#hardSeg button").forEach((x) => {
    x.classList.toggle("on", Math.abs(Number(x.dataset.hard) * 100 - pct) < 1e-9);
  });
};
// Nội quy phòng thi theo cấp độ (S1/S2, ngưỡng đỗ)
function renderExamRules() {
  const lv = levelBySeg.levelSegExam || "n2";
  const title = $("#examTitle"), rules = $("#examRules");
  if (title) title.textContent = lv === "n1" ? "⛩️ Phòng thi N1 — đúng cấu trúc thi thật" : "🏫 Phòng thi N2 — đúng cấu trúc thi thật";
  if (!rules) return;
  const pass = lv === "n1" ? "≥100" : "≥90";
  const s1 = lv === "n1" ? "từ vựng 25 + ngữ pháp 20 + đọc hiểu 25 = <b>70 câu / 110 phút</b>" : "từ vựng 30 + ngữ pháp 21 + đọc hiểu 24 = <b>75 câu / 105 phút</b>";
  const s2 = lv === "n1" ? "nghe hiểu <b>34 câu / 60 phút</b>" : "nghe hiểu <b>32 câu / 50 phút</b>";
  rules.innerHTML = `
    <p>📝 <b>Phần 1</b>: ${s1}</p>
    <p>🎧 <b>Phần 2</b>: ${s2} — mỗi câu phát <b>1 lần</b> (giọng máy miễn phí)</p>
    <p>📊 Điểm quy đổi <b>/180</b> theo 3 đầu — đỗ cần <b>${pass}</b>, <b>&lt;19</b> một đầu là trượt (điểm liệt)</p>
    <p>🔒 Hết Phần 1 <b>tự khóa bài</b>, không quay lại được — như thi thật thu bài</p>
    <p>🏆 Điểm nộp lên bảng xếp hạng <b>phòng thi</b> riêng</p>`;
}
// Khôi phục nút đã chọn (độ khó/phòng) rồi vẽ nội quy
for (const segId of ["hardSeg", "hardSegMock", "hardSegExam", "levelSeg", "levelSegMock", "levelSegExam", "levelSegBoard", "modeSeg", "modeSegMock"]) {
  const seg = document.getElementById(segId);
  if (!seg) continue;
  const want = (hardBySeg[segId] ?? levelBySeg[segId] ?? quizModeBySeg[segId]);
  seg.querySelectorAll("button").forEach((x) => {
    x.classList.toggle("on", (x.dataset.hard ?? x.dataset.level ?? x.dataset.mode) === want);
  });
}
syncHardSlider(hardBySeg.hardSeg || "0.3");
renderExamRules();

let timer = null;
function stopTimer() { if (timer) clearInterval(timer); timer = null; }

async function fetchQuiz(sec, n, hardSegId = "hardSeg", levelSegId = "levelSeg", modeSegId = "modeSeg") {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 8000);
  try {
    const recent = store.get("n2_recent", []);
    const ex = recent.length ? `&exclude=${encodeURIComponent(recent.join(","))}` : "";
    const hard = hardBySeg[hardSegId] || "0.3";
    const level = levelBySeg[levelSegId] || "n2";
    const mode = quizModeBySeg[modeSegId] || "n1";
    const r = await fetch(`/api/quiz?section=${sec}&n=${n}&mode=${mode}&hard=${hard}&level=${level}${ex}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error("http " + r.status);
    const qs = await r.json();
    const keep = [...qs.map((q) => q.id), ...recent].slice(0, 200);
    store.set("n2_recent", keep);
    return qs;
  } finally { clearTimeout(to); }
}
const netErr = (box, retry) => {
  box.innerHTML = `<div class="net-err">📡 Mất mạng rồi!<br>Bạn kiểm tra mạng rồi bấm lại nhé.<br><button>Bấm để thử lại</button></div>`;
  box.querySelector("button").onclick = retry;
};
const KEYS = ["A", "B", "C", "D"];
const seqEq = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 4 && b.length === 4 && a.every((v, i) => v === b[i]);

// Nghe: ưu tiên audio server (VOICEVOX, có cache + đa giọng hội thoại),
// rớt xuống TTS 0 đồng của trình duyệt. Đúng 1 lần/câu như luật thi thật.
async function playListening(btn, q) {
  const say = (t) => { btn.textContent = t; };
  const playUrl = (url) => new Promise((resolve) => {
    try {
      const a = new Audio(url);
      a.onended = () => resolve(true);
      a.onerror = () => resolve(false);
      a.play().then(() => say("🔊 Đang phát… (1/1)")).catch(() => resolve(false));
    } catch { resolve(false); }
  });
  const tts = () => {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
      say("⚠️ Máy này không đọc được — đọc transcript phía trên nhé");
      return;
    }
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(q.transcript);
      u.lang = "ja-JP"; u.rate = 0.95;
      const ja = synth.getVoices().filter((v) => (v.lang || "").toLowerCase().startsWith("ja"));
      if (ja.length) u.voice = ja[0];
      btn.disabled = true; say("🔊 Đang phát… (1/1)");
      u.onend = () => { say("🔊 Đã phát 1/1"); };
      u.onerror = () => { btn.disabled = false; say("🔊 Nghe lại (lỗi giọng đọc)"); };
      synth.speak(u);
    } catch { say("⚠️ Không phát được âm thanh"); }
  };
  btn.disabled = true;
  if (q.audio_url) {
    if (await playUrl(q.audio_url)) { say("🔊 Đã phát 1/1"); return; }
    btn.disabled = false;
  }
  say("🔊 Đang lấy giọng đọc…");
  try {
    const body = Array.isArray(q.turns) && q.turns.length ? { turns: q.turns } : { transcript: q.transcript };
    const r = await fetch("/api/audio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) {
      const { audio_url } = await r.json();
      q.audio_url = audio_url;
      if (await playUrl(audio_url)) { say("🔊 Đã phát 1/1"); return; }
      btn.disabled = false;
    } else { btn.disabled = false; }
  } catch { btn.disabled = false; }
  tts();
}

// ---- LUYỆN: 1 câu / màn, feedback ngay, auto-next ----
async function startQuiz() {
  stopTimer();
  const box = $("#quiz");
  box.innerHTML = `<div class="card"><p>⏳ Đang lấy câu hỏi…</p></div>`;
  let qs;
  try { qs = await fetchQuiz(section, 10, "hardSeg", "levelSeg", "modeSeg"); }
  catch { netErr(box, startQuiz); return; }
  if (!qs.length) { box.innerHTML = `<div class="card"><p>Hết câu hỏi mất rồi 😅</p></div>`; return; }

  let idx = 0, score = 0, timeLeft = 30, locked = false;
  // Thời gian theo kỹ năng: đọc tính theo độ dài đoạn văn (đoạn cỡ A4 không thể 30s),
  // sắp xếp 60s (4 mảnh cần suy luận), nghe 90s (nghe + trả lời), còn lại 30s.
  const timeFor = (q) => q.section === "reading"
    ? Math.min(240, Math.round(75 + (q.passage || "").length / 6))
    : q.qtype === "order" ? 60
    : q.section === "listening" ? 90 : 30;
  box.innerHTML = `<div class="card">
    <div class="q-top"><span class="q-count" id="qc"></span><span class="timer" id="t"></span></div>
    <div class="progress"><div id="pf"></div></div>
    <div id="q"></div></div>`;
  const tEl = box.querySelector("#t"), qEl = box.querySelector("#q"),
        qc = box.querySelector("#qc"), pf = box.querySelector("#pf");

  const tick = () => {
    timeLeft--;
    drawTimer();
    if (timeLeft <= 0) { const q = qs[idx]; q.qtype === "order" ? answerOrder(null) : answer(null); }
  };
  const drawTimer = () => {
    tEl.textContent = `⏱ Còn ${timeLeft}s`;
    tEl.classList.toggle("urgent", timeLeft <= 5);
  };
  timer = setInterval(tick, 1000);

  function show() {
    locked = false; timeLeft = timeFor(qs[idx]); drawTimer();
    const q = qs[idx];
    qc.textContent = `Câu ${idx + 1}/${qs.length}`;
    pf.style.width = (idx / qs.length * 100) + "%";
    if (q.qtype === "order") return showOrder();
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${secName(q)}</span>${stemJP(q)}</p>` +
      (q.passage ? `<div class="passage">${esc(q.passage)}</div>` : "") +
      (q.audio_url ? `<audio controls preload="auto" src="${esc(q.audio_url)}"></audio>` : "") +
      (q.transcript && !q.audio_url ? `<button class="btn-listen" id="listenBtn">🔊 Nghe (chỉ phát 1 lần)</button><p class="hint">🎙️ Giọng máy tham khảo — thi thật là giọng người đọc.</p>` : "") +
      q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="exp" id="exp" aria-live="polite"></div>
       <div class="q-actions"><button class="btn-skip" id="skip">⏭ Bỏ qua</button></div>`;
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => answer(Number(b.dataset.i)));
    qEl.querySelector("#skip").onclick = () => answer(null, true);
    const lb0 = qEl.querySelector("#listenBtn");
    if (lb0) lb0.onclick = () => playListening(lb0, q);
  }

  // SẮP XẾP (並べ替え): bấm từng mảnh theo đúng thứ tự câu.
  function showOrder() {
    const q = qs[idx];
    const seq = [];
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${secName(q)}・sắp xếp</span>${stemJP(q)}</p>` +
      `<div class="order-slots" id="oslots">${[0, 1, 2, 3].map((i) => `<button class="oslot" data-s="${i}">＿</button>`).join("")}</div>` +
      q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="exp" id="exp" aria-live="polite"></div>
       <div class="q-actions"><button class="btn-skip" id="skip">⏭ Bỏ qua</button><button class="btn-skip" id="undo">↩ Xóa mảnh cuối</button></div>`;
    const paint = () => {
      qEl.querySelectorAll(".oslot").forEach((s) => {
        const v = seq[Number(s.dataset.s)];
        s.textContent = v == null ? "＿" : q.choices[v];
        s.classList.toggle("filled", v != null);
      });
      qEl.querySelectorAll(".choice").forEach((b) => b.classList.toggle("picked", seq.includes(Number(b.dataset.i))));
    };
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => {
      if (locked) return;
      const i = Number(b.dataset.i);
      if (!seq.includes(i) && seq.length < 4) { seq.push(i); paint(); if (seq.length === 4) answerOrder(seq); }
    });
    qEl.querySelectorAll(".oslot").forEach((s) => s.onclick = () => {
      if (locked) return;
      seq.splice(Number(s.dataset.s), 1); paint();
    });
    qEl.querySelector("#undo").onclick = () => { if (!locked) { seq.pop(); paint(); } };
    qEl.querySelector("#skip").onclick = () => answerOrder(null, true);
    const lb = qEl.querySelector("#listenBtn");
    if (lb) lb.onclick = () => playListening(lb, q);
  }

  function answerOrder(seq, skipped = false) {
    if (locked) return; locked = true;
    const q = qs[idx];
    const ok = !skipped && seqEq(seq, q.order);
    if (ok) score++;
    const st = xp();
    st.streak = ok ? st.streak + 1 : 0;
    st.best = Math.max(st.best || 0, st.streak);
    const gained = award(ok, st.streak);
    st[q.section === "vocab" ? "vocab" : "grammar"] += gained;
    store.set("xp", st); renderXp();
    buzz(ok);
    if (ok && gained) xpFloat(`+${gained} XP 🎉`);
    const hist = store.get("hist", {});
    hist[q.id] = { wrong: ok ? 0 : (hist[q.id]?.wrong ?? 0) + 1, last: Date.now() };
    store.set("hist", hist);
    const right = q.order.map((i) => q.choices[i]).join("");
    qEl.querySelectorAll(".choice").forEach((b) => b.disabled = true);
    const exp = qEl.querySelector("#exp");
    exp.className = "exp show " + (ok ? "ok" : "ng");
    exp.innerHTML = ok
      ? `✅ <b>Đúng rồi!</b> +${gained} XP<br>${esc(right)}<br>${q.explanation_vi}`
      : skipped
        ? `⏭ <b>Bỏ qua.</b> Đáp án: <b>${esc(right)}</b><br>${q.explanation_vi}`
        : `❌ <b>Sai rồi.</b> Đáp án: <b>${esc(right)}</b><br>${q.explanation_vi}`;
    qEl.querySelector(".q-actions").innerHTML = `<button class="btn-next" id="nx">Tiếp tục →</button>`;
    const go = () => { idx++; idx >= qs.length ? finish() : show(); };
    qEl.querySelector("#nx").onclick = go;
    setTimeout(() => { if (locked) go(); }, 4000);
  }

  function answer(pick, skipped = false) {
    if (locked) return; locked = true;
    const q = qs[idx];
    const ok = pick === q.answer;
    if (ok) score++;
    const st = xp();
    st.streak = ok ? st.streak + 1 : 0;
    st.best = Math.max(st.best || 0, st.streak);
    const gained = award(ok, st.streak);
    st[q.section === "vocab" ? "vocab" : "grammar"] += gained;
    store.set("xp", st); renderXp();
    buzz(ok);
    if (ok && gained) xpFloat(`+${gained} XP 🎉`);

    const hist = store.get("hist", {});
    hist[q.id] = { wrong: ok ? 0 : (hist[q.id]?.wrong ?? 0) + 1, last: Date.now() };
    store.set("hist", hist);

    qEl.querySelectorAll(".choice").forEach((b) => {
      const i = Number(b.dataset.i);
      b.disabled = true;
      if (i === q.answer) b.classList.add("correct");
      else if (i === pick) b.classList.add("wrong");
    });
    const exp = qEl.querySelector("#exp");
    exp.className = "exp show " + (ok ? "ok" : "ng");
    exp.innerHTML = ok
      ? `✅ <b>Đúng rồi!</b> +${gained} XP<br>${q.explanation_vi}`
      : skipped
        ? `⏭ <b>Bỏ qua.</b> Đáp án: <b>${q.choices[q.answer]}</b><br>${q.explanation_vi}`
        : `❌ <b>Sai rồi.</b> Đáp án: <b>${q.choices[q.answer]}</b><br>${q.explanation_vi}`;
    qEl.querySelector(".q-actions").innerHTML = `<button class="btn-next" id="nx">Tiếp tục →</button>`;
    const go = () => { idx++; idx >= qs.length ? finish() : show(); };
    qEl.querySelector("#nx").onclick = go;
    setTimeout(() => { if (locked) go(); }, 4000); // auto-next, tay chậm vẫn qua
  }

  function finish() {
    stopTimer();
    const pct = Math.round(score / qs.length * 100);
    const face = pct >= 80 ? "🦄 Xuất sắc!" : pct >= 60 ? "🎉 Làm tốt lắm!" : "💪 Cố thêm chút nữa!";
    pf.style.width = "100%"; tEl.textContent = "Xong!";
    qEl.innerHTML = `<div class="result"><p class="big">${pct >= 60 ? "🎉" : "💪"}</p>
      <h3>${face}</h3><p>Bạn đúng <b>${score}/${qs.length}</b> (${pct}%)</p>
      <div class="q-actions"><button class="btn-next" id="again">Chơi lại</button></div></div>`;
    qEl.querySelector("#again").onclick = startQuiz;
  }
  show();
}

// ---- MOCK: timer tổng, KHÔNG hiện đáp án, cuối mới chấm ----
async function startMock() {
  stopTimer();
  const box = $("#mock");
  box.innerHTML = `<div class="card"><p>⏳ Đang chuẩn bị đề thi…</p></div>`;
  let qs;
  try { qs = await fetchQuiz("all", 20, "hardSegMock", "levelSegMock", "modeSegMock"); }
  catch { netErr(box, startMock); return; }

  let idx = 0, timeLeft = 600;
  const t0 = Date.now();
  submitting = false;
  const picks = new Array(qs.length).fill(null);
  box.innerHTML = `<div class="card">
    <div class="q-top"><span class="q-count" id="mc"></span><span class="timer" id="mt"></span></div>
    <div class="progress"><div id="mpf"></div></div>
    <div id="mq"></div></div>`;
  const tEl = box.querySelector("#mt"), qEl = box.querySelector("#mq"),
        mc = box.querySelector("#mc"), mpf = box.querySelector("#mpf");
  const drawT = () => {
    tEl.textContent = `⏱ ${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`;
    tEl.classList.toggle("urgent", timeLeft <= 60);
  };
  drawT();
  timer = setInterval(() => { timeLeft--; drawT(); if (timeLeft <= 0) finish(); }, 1000);

  function show() {
    const q = qs[idx];
    mc.textContent = `Câu ${idx + 1}/${qs.length}`;
    mpf.style.width = (idx / qs.length * 100) + "%";
    if (q.qtype === "order") return showOrderMock();
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${secName(q)}</span>${stemJP(q)}</p>` +
      (q.passage ? `<div class="passage">${esc(q.passage)}</div>` : "") +
      (q.audio_url ? `<audio controls preload="auto" src="${esc(q.audio_url)}"></audio>` : "") +
      (q.transcript && !q.audio_url ? `<button class="btn-listen" id="listenBtn">🔊 Nghe (chỉ phát 1 lần)</button><p class="hint">🎙️ Giọng máy tham khảo — thi thật là giọng người đọc.</p>` : "") +
      q.choices.map((c, i) => `<button class="choice ${picks[idx] === i ? "picked" : ""}" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="q-actions">
        ${idx > 0 ? `<button class="btn-skip" id="back">← Trước</button>` : ""}
        <button class="btn-next" id="mnext">${idx === qs.length - 1 ? "Nộp bài" : "Câu tiếp →"}</button>
      </div>`;
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => {
      picks[idx] = Number(b.dataset.i);
      qEl.querySelectorAll(".choice").forEach((x) => x.classList.remove("picked"));
      b.classList.add("picked");
    });
    const back = qEl.querySelector("#back");
    if (back) back.onclick = () => { idx--; show(); };
    qEl.querySelector("#mnext").onclick = () => {
      if (idx === qs.length - 1) finish();
      else { idx++; show(); }
    };
    const lb1 = qEl.querySelector("#listenBtn");
    if (lb1) lb1.onclick = () => playListening(lb1, q);
  }

  // Mock: sắp xếp — bấm từng mảnh, nhớ dãy đã bấm để chấm lúc nộp.
  function showOrderMock() {
    const q = qs[idx];
    const seq = Array.isArray(picks[idx]) ? [...picks[idx]] : [];
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${secName(q)}・sắp xếp</span>${stemJP(q)}</p>` +
      `<div class="order-slots" id="oslots">${[0, 1, 2, 3].map((i) => `<button class="oslot" data-s="${i}">＿</button>`).join("")}</div>` +
      q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="q-actions">
        ${idx > 0 ? `<button class="btn-skip" id="back">← Trước</button>` : ""}
        <button class="btn-next" id="mnext">${idx === qs.length - 1 ? "Nộp bài" : "Câu tiếp →"}</button>
      </div>`;
    const paint = () => {
      qEl.querySelectorAll(".oslot").forEach((s) => {
        const v = seq[Number(s.dataset.s)];
        s.textContent = v == null ? "＿" : q.choices[v];
        s.classList.toggle("filled", v != null);
      });
      qEl.querySelectorAll(".choice").forEach((b) => b.classList.toggle("picked", seq.includes(Number(b.dataset.i))));
    };
    paint();
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => {
      const i = Number(b.dataset.i);
      if (!seq.includes(i) && seq.length < 4) { seq.push(i); picks[idx] = [...seq]; paint(); }
    });
    qEl.querySelectorAll(".oslot").forEach((s) => s.onclick = () => {
      seq.splice(Number(s.dataset.s), 1); picks[idx] = [...seq]; paint();
    });
    const back = qEl.querySelector("#back");
    if (back) back.onclick = () => { idx--; show(); };
    qEl.querySelector("#mnext").onclick = () => {
      if (idx === qs.length - 1) finish();
      else { idx++; show(); }
    };
  }

  async function finish() {
    if (submitting) return;
    submitting = true;
    stopTimer();
    let score = 0;
    const rows = qs.map((q, i) => {
      const ok = q.qtype === "order" ? seqEq(picks[i], q.order) : picks[i] === q.answer;
      if (ok) score++;
      return { q, pick: picks[i], ok };
    });
    const pct = Math.round(score / qs.length * 100);
    const pass = pct >= 60;
    const st = xp();
    if (pass) { st.vocab += 20; st.streak += 1; store.set("xp", st); renderXp(); xpFloat("+20 XP 🎉"); buzz(true); }
    else buzz(false);
    const duration_sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
    mpf.style.width = "100%"; tEl.textContent = timeLeft <= 0 ? "Hết giờ!" : "Đã nộp!";
    qEl.innerHTML = `<div class="result"><p class="big">${pass ? "🏆" : "📝"}</p>
      <h3>${timeLeft <= 0 ? "Hết giờ! " : ""}Bạn đúng ${score}/${qs.length} (${pct}%)</h3>
      <p class="hint">${pass ? "Đạt mock mini! Thưởng +20 XP 🎉" : "Chưa đạt 60% — ôn tiếp nhé 💪"}</p></div>
      <div id="lbslot"><p class="hint">⏳ Đang nộp điểm…</p></div>` +
      rows.map((r, i) => {
        const isOrder = r.q.qtype === "order";
        const picked = isOrder
          ? (Array.isArray(r.pick) && r.pick.length ? r.pick.map((k) => r.q.choices[k]).join("") : "bỏ trống")
          : (r.pick == null ? "bỏ trống" : r.q.choices[r.pick]);
        const right = isOrder ? r.q.order.map((k) => r.q.choices[k]).join("") : r.q.choices[r.q.answer];
        return `<div class="exp show ${r.ok ? "ok" : "ng"}">Câu ${i + 1}: ${r.ok ? "✅ Đúng" : `❌ Bạn chọn: <b>${esc(picked)}</b> — đáp án: <b>${esc(right)}</b>`}<br>💡 ${r.q.explanation_vi}</div>`;
      }).join("") +
      `<div class="q-actions"><button class="btn-next" id="magain">Thi lại</button></div>`;
    qEl.querySelector("#magain").onclick = startMock;
    const slot = qEl.querySelector("#lbslot");
    // Thi thử chỉ luyện local (vẫn +XP/streak) — BXH chỉ tôn vinh bài thi thật ở Phòng thi.
    slot.innerHTML = `<p class="hint">📝 Thi thử chỉ để luyện — muốn lên bảng xếp hạng thì vào <b>⛩️ Phòng thi</b> nhé!</p>`;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  show();
}

// ---- PHÒNG THI N2: đề /api/exam, 3 đầu điểm /60, đỗ ≥90 + liệt ≥19 ----
const PART_LABEL_VI = { lang: "Ngôn ngữ", reading: "Đọc hiểu", listening: "Nghe hiểu" };
const secName = (q) => q.section === "vocab" ? "Từ vựng" : q.section === "grammar" ? "Ngữ pháp" : q.section === "reading" ? `Đọc hiểu${q.mondai ? `・${q.mondai}` : ""}` : "Nghe hiểu";
const stemJP = (q) => String(q.stem ?? "").replace(/\s*\([^()]*\)\s*$/, "");
async function fetchExam() {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 15000);
  try {
    const recent = store.get("n2_recent", []);
    const level = levelBySeg.levelSegExam || "n2";
    const params = [`level=${level}`, `hard=${hardBySeg.hardSegExam || "0.3"}`];
    if (recent.length) params.push(`exclude=${encodeURIComponent(recent.join(","))}`);
    const r = await fetch(`/api/exam?${params.join("&")}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error("http " + r.status);
    const paper = await r.json();
    const all = paper.sections.flatMap((s) => s.questions);
    const keep = [...all.map((q) => q.id), ...recent].slice(0, 200);
    store.set("n2_recent", keep);
    return paper;
  } finally { clearTimeout(to); }
}
// Quy đổi tham khảo: mỗi phần → /60, tổng → /180 (JLPT thật dùng IRT, không công bố).
// N1 đỗ ≥100, N2 đỗ ≥90; liệt <19/60 chung cả 2 cấp độ.
function gradeExamClient(picks, paper, level = "n2") {
  let score = 0;
  const parts = {};
  for (const p of paper.parts) {
    let correct = 0;
    for (const id of p.questionIds) {
      const i = paper.questions.findIndex((q) => q.id === id);
      if (i >= 0 && picks[i] === paper.questions[i].answer) correct++;
    }
    parts[p.part] = {
      correct, total: p.questionIds.length,
      scaled: p.questionIds.length ? Math.round(correct / p.questionIds.length * 60) : null,
    };
  }
  score = paper.questions.filter((q, i) => picks[i] === q.answer).length;
  const scaledTotal = paper.questions.length === 0 ? 0 : Math.round(score / paper.questions.length * 180);
  const failedParts = Object.keys(parts).filter((k) => parts[k].scaled !== null && parts[k].scaled < 19);
  const passTotal = level === "n1" ? 100 : 90;
  return { score, scaledTotal, parts, failedParts, pass: scaledTotal >= passTotal && failedParts.length === 0 };
}
async function startExam() {
  stopTimer();
  const box = $("#exam");
  box.innerHTML = `<div class="card"><p>⏳ Đang phát đề thi…</p></div>`;
  let paper;
  try { paper = await fetchExam(); }
  catch { netErr(box, startExam); return; }
  const qs = paper.sections.flatMap((s) => s.questions);
  const s1len = paper.sections[0].questions.length;
  if (!qs.length) { box.innerHTML = `<div class="card"><p>Hết câu hỏi mất rồi 😅</p></div>`; return; }
  const secStart = (sec) => sec === 0 ? 0 : s1len;
  const secEnd = (sec) => sec === 0 ? s1len : qs.length;
  const secLabel = (sec) => sec === 0 ? "Phần 1 · Ngôn ngữ + Đọc hiểu" : "Phần 2 · Nghe hiểu";
  const missing = Object.keys(paper.coverage).filter((k) => paper.coverage[k].have < paper.coverage[k].need)
    .map((k) => `${PART_LABEL_VI[k]} ${paper.coverage[k].have}/${paper.coverage[k].need}`).join(" · ");
  let idx = 0, sec = 0, timeLeft = paper.sections[0].durationSec, confirmUntil = 0;
  const t0 = Date.now(); submitting = false;
  const picks = new Array(qs.length).fill(null);
  const partOf = (i) => qs[i].section === "vocab" ? "言語知識・文字語彙" : qs[i].section === "grammar" ? "言語知識・文法" : qs[i].section === "reading" ? `読解・${qs[i].mondai || "読解"}` : `聴解・${qs[i].mondai || "聴解"}`;
  box.innerHTML = `<div class="card">
    <div class="q-top"><span class="q-count" id="ec"></span><span class="timer" id="et"></span><button class="btn-skip" id="ecancel">✕ Hủy bài</button></div>
    <div class="progress"><div id="epf"></div></div>
    ${missing ? `<p class="hint" id="cov">📌 Đề chuẩn còn thiếu: ${missing} — đang bổ sung thêm.</p>` : `<p class="hint" id="cov">📌 Đủ đề chuẩn N2: 75 + 32 câu.</p>`}
    <div class="exam-grid" id="egrid" role="group" aria-label="Danh sách câu"></div>
    <div id="eq"></div></div>`;
  const tEl = box.querySelector("#et"), qEl = box.querySelector("#eq"),
        ec = box.querySelector("#ec"), epf = box.querySelector("#epf"),
        grid = box.querySelector("#egrid");
  const drawT = () => {
    tEl.textContent = `⏱ ${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`;
    tEl.classList.toggle("urgent", timeLeft <= 300);
  };
  drawT();
  timer = setInterval(() => {
    timeLeft--; drawT();
    if (timeLeft > 0) return;
    if (sec === 0) advanceSection(true);
    else finish();
  }, 1000);
  // Hủy bài giữa chừng (2 chạm chống bấm nhầm): dừng timer, xóa bài làm, về màn hình chờ.
  let cancelUntil = 0;
  const cancelBtn = box.querySelector("#ecancel");
  cancelBtn.onclick = () => {
    if (Date.now() < cancelUntil) {
      stopTimer();
      box.innerHTML = "";
      document.querySelector("#tab-exam").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    cancelUntil = Date.now() + 8000;
    cancelBtn.textContent = "Bấm lại để hủy bài";
  };

  function advanceSection(auto) {
    stopTimer();
    sec = 1; idx = s1len; confirmUntil = 0;
    ec.textContent = `Hết Phần 1${auto ? " (hết giờ — tự nộp)" : ""} · sang Phần 2`;
    epf.style.width = (picks.filter((p) => p != null).length / qs.length * 100) + "%";
    drawGrid();
    qEl.innerHTML = `<div class="result"><p class="big">🎧</p>
      <h3>Phần 2 · Nghe hiểu (${paper.sections[1].questions.length} câu / 50 phút)</h3>
      <p class="hint">Mỗi câu chỉ phát <b>1 lần</b>. Bài Phần 1 đã khóa — không quay lại được (như thi thật thu bài).</p>
      ${missing.includes("Nghe") ? `<p class="hint">📌 Phần nghe hiện có ${paper.coverage.listening.have}/${paper.coverage.listening.need} câu — đang bổ sung.</p>` : ""}
      <div class="q-actions"><button class="btn-next" id="gos2">Bắt đầu Phần 2 →</button></div></div>`;
    qEl.querySelector("#gos2").onclick = () => {
      timeLeft = paper.sections[1].durationSec;
      drawT();
      timer = setInterval(() => { timeLeft--; drawT(); if (timeLeft <= 0) finish(); }, 1000);
      show();
    };
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function drawGrid() {
    const items = [];
    for (let i = secStart(sec); i < secEnd(sec); i++) items.push(i);
    grid.innerHTML = items.map((i) =>
      `<button data-i="${i}" class="${picks[i] != null ? "done" : ""}${i === idx ? " now" : ""}" aria-label="Câu ${i + 1}${picks[i] != null ? " đã làm" : ""}">${i + 1}</button>`).join("");
    grid.querySelectorAll("button").forEach((b) => b.onclick = () => { idx = Number(b.dataset.i); show(); });
  }
  function sectionBlanks() { return picks.slice(secStart(sec), secEnd(sec)).filter((p) => p == null).length; }
  function show() {
    const q = qs[idx];
    ec.textContent = `Phần ${sec + 1}/2 · Câu ${idx + 1}/${qs.length} · ${partOf(idx)}`;
    epf.style.width = (picks.filter((p) => p != null).length / qs.length * 100) + "%";
    drawGrid();
    const isLast = idx === qs.length - 1;
    const isSecEnd = !isLast && idx === secEnd(sec) - 1 && sec === 0;
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${secName(q)}</span>${stemJP(q)}</p>` +
      (q.passage ? `<div class="passage">${esc(q.passage)}</div>` : "") +
      (q.audio_url ? `<audio controls preload="auto" src="${esc(q.audio_url)}"></audio>` : "") +
      (q.transcript && !q.audio_url ? `<button class="btn-listen" id="listenBtn">🔊 Nghe (chỉ phát 1 lần)</button><p class="hint">🎙️ Giọng máy tham khảo — thi thật là giọng người đọc.</p>` : "") +
      q.choices.map((c, i) => `<button class="choice ${picks[idx] === i ? "picked" : ""}" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="q-actions">
        ${idx > secStart(sec) ? `<button class="btn-skip" id="eback">← Trước</button>` : ""}
        ${isLast ? `<button class="btn-next" id="esubmit">Nộp bài</button>` : isSecEnd ? `<button class="btn-next" id="enext">Nộp Phần 1 →</button>` : `<button class="btn-next" id="enext">Câu tiếp →</button>`}
      </div>`;
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => {
      picks[idx] = Number(b.dataset.i);
      qEl.querySelectorAll(".choice").forEach((x) => x.classList.remove("picked"));
      b.classList.add("picked");
      drawGrid();
      epf.style.width = (picks.filter((p) => p != null).length / qs.length * 100) + "%";
    });
    const back = qEl.querySelector("#eback");
    if (back) back.onclick = () => { idx--; show(); };
    // Nghe: giọng server trước (VOICEVOX), rớt xuống TTS trình duyệt.
    const lb = qEl.querySelector("#listenBtn");
    if (lb) lb.onclick = () => playListening(lb, q);
    const next = qEl.querySelector("#enext");
    if (next) next.onclick = () => {
      if (isSecEnd) {
        const blank = sectionBlanks();
        if (Date.now() < confirmUntil || blank === 0) { advanceSection(false); return; }
        confirmUntil = Date.now() + 8000;
        next.textContent = `Phần 1 còn ${blank} câu trống — bấm lại để sang Phần 2`;
        return;
      }
      idx++; show();
    };
    const sub = qEl.querySelector("#esubmit");
    if (sub) sub.onclick = () => {
      const blank = picks.filter((p) => p == null).length;
      if (Date.now() < confirmUntil || blank === 0) { finish(); return; }
      confirmUntil = Date.now() + 8000;
      sub.textContent = `Còn ${blank} câu trống — bấm lại để nộp`;
    };
  }

  async function finish() {
    if (submitting) return;
    submitting = true;
    stopTimer();
    const g = gradeExamClient(picks, { questions: qs, parts: paper.parts }, levelBySeg.levelSegExam || "n2");
    const rows = qs.map((q, i) => ({ q, pick: picks[i], ok: picks[i] === q.answer }));
    const st = xp();
    if (g.pass) { st.vocab += 30; st.streak += 1; store.set("xp", st); renderXp(); xpFloat("+30 XP 🎉"); buzz(true); }
    else buzz(false);
    const duration_sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
    const partLine = (k) => g.parts[k].scaled === null
      ? `${PART_LABEL_VI[k]}: 🔒 sắp có`
      : `${PART_LABEL_VI[k]} ${g.parts[k].scaled}/60${g.failedParts.includes(k) ? " ⚠️liệt" : ""}`;
    epf.style.width = "100%"; tEl.textContent = timeLeft <= 0 ? "Hết giờ — tự nộp!" : "Đã nộp!";
    qEl.innerHTML = `<div class="result"><p class="big">${g.pass ? "🌸" : "📝"}</p>
      <h3>${timeLeft <= 0 ? "Hết giờ! " : ""}${g.pass ? "合格 — Đỗ rồi!" : "不合格 — Chưa đỗ"}</h3>
      <p><b>${g.scaledTotal}/180</b> (đúng ${g.score}/${qs.length})</p>
      <p class="hint">${partLine("lang")} · ${partLine("reading")} · ${partLine("listening")}</p>
      ${g.failedParts.length ? `<p class="hint">⚠️ Điểm liệt (&lt;19/60): ${g.failedParts.map((k) => PART_LABEL_VI[k]).join(", ")} — giỏi phần khác cũng không gánh được.</p>` : ""}
      <p class="hint">Điểm quy đổi tham khảo (JLPT thật chấm theo IRT, không công bố cách quy đổi). Đọc/nghe có dữ liệu mới tính đỗ chuẩn.</p>
      ${g.pass ? "<p class='hint'>Đạt! Thưởng +30 XP 🎉</p>" : "<p class='hint'>Ôn tiếp nhé 💪</p>"}</div>
      <div id="elbslot"><p class="hint">⏳ Đang nộp điểm…</p></div>` +
      rows.map((r, i) => `<div class="exp show ${r.ok ? "ok" : "ng"}">Câu ${i + 1} [${secName(r.q)}]: ${r.ok ? "✅ Đúng" : `❌ Bạn chọn: <b>${r.pick == null ? "bỏ trống" : esc(r.q.choices[r.pick])}</b> — đáp án đúng phải là: <b>${r.q.choices[r.q.answer]}</b>`}<br>💡 ${r.q.explanation_vi}</div>`).join("") +
      `<div class="q-actions"><button class="btn-next" id="eagain">Thi lại</button></div>`;
    qEl.querySelector("#eagain").onclick = startExam;
    const slot = qEl.querySelector("#elbslot");
    const tok = myToken();
    if (!tok) {
      slot.innerHTML = `<p class="hint">📝 Đăng nhập để lên bảng xếp hạng chung.</p>`;
    } else {
      const attempt = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
      const payload = { token: tok, mode: "exam", level: levelBySeg.levelSegExam || "n2", score: g.score, total: qs.length, duration_sec, client_attempt_id: attempt };
      try {
        const j = await postScore(payload);
        slot.innerHTML = `<h3 style="margin:12px 0 4px">🏆 Top 10 phòng thi</h3>` + boardHtml(j.top || [], j.myRank || null);
      } catch (e) {
        store.set("n2_pending", payload);
        const msg = (e && e.status === 401) ? "Phiên hết hạn, đăng nhập lại." : ((e && e.msg) || "Mất mạng.");
        slot.innerHTML = `<p class="hint">⚠️ Chưa nộp được (${esc(msg)}). Bài đã lưu trong máy.</p>
          <div class="q-actions"><button class="btn-next" id="elbslotRetry">Nộp lại</button></div>`;
        slot.querySelector("#elbslotRetry").onclick = async () => {
          try {
            const j = await postScore({ token: myToken(), ...store.get("n2_pending", payload) });
            store.set("n2_pending", null);
            slot.innerHTML = `<h3 style="margin:12px 0 4px">🏆 Top 10 phòng thi</h3>` + boardHtml(j.top || [], j.myRank || null);
          } catch (e2) { slot.querySelector(".hint").textContent = `⚠️ ${(e2 && e2.msg) || "Mất mạng."} Bài vẫn lưu trong máy.`; }
        };
      }
    }
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  show();
}

function renderProgress() {
  const hist = store.get("hist", {});
  const ids = Object.keys(hist);
  const weak = ids.filter((k) => hist[k].wrong > 0).length;
  const v = xp();
  $("#progress").innerHTML = `<div class="card" style="margin:8px 0">Đã làm: <b>${ids.length}</b> câu · Câu hay sai: <b>${weak}</b><br>⭐ Từ vựng <b>${v.vocab}</b> · 📖 Ngữ pháp <b>${v.grammar}</b> · 🔥 Streak <b>${v.streak}</b></div>`;
  const badges = [];
  if (ids.length >= 10) badges.push("🌱 Chăm chỉ (10 câu)");
  if (ids.length >= 50) badges.push("🚀 Siêu tốc (50 câu)");
  if ((v.best || 0) >= 5) badges.push(`🔥 Streak ${v.best}`);
  if (v.vocab + v.grammar >= 200) badges.push("⭐ 200 XP");
  $("#badges").innerHTML = badges.length ? badges.map((b) => `<span class="badge">${b}</span>`).join("") : `<p class="hint">Chơi 10 câu để mở huy hiệu đầu tiên 🌱</p>`;
  renderHistory();
}
const MODE_LABEL = { exam: "⛩️ Phòng thi", mock: "✏️ Thi thử" };
async function renderHistory() {
  const box = $("#history");
  if (!box) return;
  const tok = myToken();
  if (!tok) { box.innerHTML = `<p class="hint">Đăng nhập để xem lịch sử thi của bạn.</p>`; return; }
  box.innerHTML = `<p class="hint">⏳ Đang tải lịch sử…</p>`;
  try {
    const r = await fetch(`/api/history?token=${encodeURIComponent(tok)}`);
    if (r.status === 401) { box.innerHTML = `<p class="hint">Phiên hết hạn, đăng nhập lại.</p>`; return; }
    if (r.status === 503) { box.innerHTML = `<p class="hint">Database chưa bật — báo admin nhé.</p>`; return; }
    const rows = await r.json();
    if (!rows.length) { box.innerHTML = `<p class="hint">Chưa có bài thi nào — vào ⛩️ Phòng thi làm bài đầu tiên đi!</p>`; return; }
    box.innerHTML = rows.map((h) => {
      const d = new Date(h.created_at);
      const when = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      const mins = Math.floor(h.duration_sec / 60), secs = String(h.duration_sec % 60).padStart(2, "0");
      const pct = h.total ? Math.round(h.score / h.total * 100) : 0;
      return `<div class="board-row"><span class="rank">${MODE_LABEL[h.mode] || esc(h.mode)}</span><span class="who-name"><b>${h.score}/${h.total}</b> (${pct}%) · ${mins}:${secs}</span><span class="pts">${when}</span></div>`;
    }).join("");
  } catch { box.innerHTML = `<p class="hint">📡 Mất mạng rồi — mở lại tab để thử lại.</p>`; }
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const myToken = () => store.get("n2_token", null);
const myName = () => store.get("n2_name", null);
let submitting = false;

function boot() {
  renderXp();
  const name = myName();
  if (myToken() && name) {
    $("#whoRow").hidden = false; $("#whoName").textContent = name;
    document.querySelector(".bottomnav").hidden = false;
    showTab("luyen");
  } else {
    $("#whoRow").hidden = true;
    document.querySelector(".bottomnav").hidden = true;
    showTab("user");
  }
  checkPending();
}
function regError(msg) { const e = $("#regErr"); e.hidden = !msg; e.textContent = msg || ""; }
function readCreds() {
  const username = $("#nickInput").value, password = $("#pinInput").value;
  if (username.trim().length < 2) { regError("Tên đăng nhập ít nhất 2 ký tự."); return null; }
  if (password.length < 4) { regError("Mật khẩu ít nhất 4 ký tự."); return null; }
  return { username: username.trim(), password };
}
async function auth(path, creds, okCode) {
  regError("");
  $("#loginBtn").disabled = true; $("#regBtn").disabled = true;
  try {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(creds) });
    const j = await r.json().catch(() => ({}));
    if ((r.status === okCode) && j.token) {
      store.set("n2_token", j.token); store.set("n2_name", (j.nickname || creds.username).trim());
      boot();
    }
    else if (r.status === 409) regError("Tên này có người dùng rồi, chọn tên khác.");
    else if (r.status === 401) regError("Sai tên hoặc mật khẩu.");
    else if (r.status === 503) { $("#sbNote").hidden = false; regError("Database chưa bật — báo admin nhé."); }
    else regError(j.error_vi || "Lỗi, thử lại sau.");
  } catch { regError("📡 Mất mạng rồi — kiểm tra mạng rồi bấm lại."); }
  $("#loginBtn").disabled = false; $("#regBtn").disabled = false;
}
async function register() { const c = readCreds(true); if (c) await auth("/api/users", c, 201); }
async function login() { const c = readCreds(false); if (c) await auth("/api/login", c, 200); }

function boardHtml(top, myRank) {
  if (!top.length) return `<p class="board-empty">Chưa có ai nộp bài — bạn làm người đầu tiên đi! 🏁</p>`;
  const medal = ["🥇", "🥈", "🥉"];
  const me = myName();
  let h = top.map((e, i) => {
    const mins = Math.floor(e.duration_sec / 60), secs = String(e.duration_sec % 60).padStart(2, "0");
    return `<div class="board-row${me && e.user === me ? " me" : ""}"><span class="rank">${medal[i] || (i + 1)}</span><span class="who-name">${esc(e.user)}${me && e.user === me ? " (bạn)" : ""}</span><span class="pts">${e.score}/${e.total} · ${mins}:${secs}</span></div>`;
  }).join("");
  if (myRank && myRank > top.length) h += `<p class="my-rank">Bạn đứng thứ ${myRank} — cố lên! 💪</p>`;
  else if (myRank) h += `<p class="my-rank">Bạn đứng thứ ${myRank}! 🎉</p>`;
  return h;
}
// ---- Lớp học N1 ----
const SEC_ICON = { vocab: "🈷️", grammar: "🧩", reading: "📖", listening: "🎧" };
async function renderLop() {
  const box = $("#lopList");
  box.innerHTML = `<p class="board-empty">⏳ Đang tải lộ trình…</p>`;
  try {
    const r = await fetch(`/api/curriculum?token=${encodeURIComponent(myToken())}`);
    if (r.status === 503) { box.innerHTML = `<p class="board-empty">Database chưa bật.<br>Báo admin nhé.</p>`; return; }
    if (!r.ok) throw new Error("http " + r.status);
    const j = await r.json();
    box.innerHTML = (j.lessons || []).map((l) => {
      const icon = l.status === "done" ? "✅" : l.status === "open" ? "▶️" : "🔒";
      return `<button class="les-item" data-id="${l.id}" ${l.status === "locked" ? "disabled" : ""}>
        <span class="les-ico">${icon}</span>
        <span class="les-main"><b>Buổi ${l.index}: ${l.title}</b>
        <small>${SEC_ICON[l.section] || ""} ${l.section}</small></span>
      </button>`;
    }).join("");
    box.querySelectorAll(".les-item:not([disabled])").forEach((b) => b.onclick = () => openLesson(b.dataset.id));
  } catch { box.innerHTML = `<p class="board-empty">📡 Mất mạng rồi — bấm "Tải lại" để thử lại.</p>`; }
}
let lesHw = [];
async function openLesson(id) {
  showTab("lesson");
  const box = $("#lesson");
  $("#lesChat").innerHTML = "";
  box.innerHTML = `<p class="board-empty">⏳ Đang mở bài…</p>`;
  try {
    const r = await fetch(`/api/lesson?id=${encodeURIComponent(id)}&token=${encodeURIComponent(myToken())}`);
    if (!r.ok) { const j = await r.json().catch(() => ({})); box.innerHTML = `<p class="board-empty">${j.error_vi || "Không mở được bài."}</p>`; return; }
    const j = await r.json();
    lesHw = j.homework || [];
    const goals = (j.lesson.goals_vi || []).map((g) => `<li>${g}</li>`).join("");
    const examples = (j.examples || []).map((q, i) =>
      `<p class="q"><b>Vd ${i + 1}:</b> ${q.stem}<br>→ <b>${q.choices[q.answer]}</b> — ${q.explanation_vi || ""}</p>`).join("");
    const hw = lesHw.map((q, i) =>
      `<div class="hw-q" data-i="${i}"><p class="q"><b>Câu ${i + 1}:</b> ${q.passage ? `<br><span class="passage">${q.passage}</span><br>` : ""}${q.transcript ? `<br><span class="transcript">🎧 ${q.transcript}</span><br>` : ""}${q.stem}</p>` +
      q.choices.map((c, k) => `<label class="hw-opt"><input type="radio" name="hw${i}" value="${k}"> ${c}</label>`).join("") +
      `<p class="hint hw-exp" hidden></p></div>`).join("");
    box.innerHTML = `
      <p class="hello">${j.lesson.title}</p>
      <p class="hint">Buổi ${j.lesson.index} · ${SEC_ICON[j.lesson.section] || ""} ${j.lesson.section}${j.last_score ? ` · lần trước: <b>${j.last_score.hw_score}/${j.last_score.hw_total}</b>` : ""}</p>
      <h2>🎯 Mục tiêu</h2><ul class="les-goals">${goals}</ul>
      <h2>📖 Bài giảng</h2><p class="les-body">${j.lesson.lesson_vi}</p>
      <h2>💡 Ví dụ</h2>${examples || `<p class="hint">Buổi này không có ví dụ riêng.</p>`}
      <h2>🏠 Bài tập về nhà (${lesHw.length} câu)</h2>${hw}
      <div class="q-actions"><button class="btn-next" id="hwSubmit">Nộp bài</button></div>
      <p class="reg-err" id="hwErr" hidden></p><div id="hwResult"></div>`;
    $("#hwSubmit").onclick = submitHomework.bind(null, j.lesson.id);
  } catch { box.innerHTML = `<p class="board-empty">📡 Mất mạng rồi — quay lại thử sau.</p>`; }
}
// ---- Chat hỏi đáp AI trong buổi (khung #lesChat do openLesson để sẵn) ----
let lesId = null;
const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _openLesson = openLesson;
openLesson = async function (id) {
  lesId = id;
  renderChatShell();
  await _openLesson(id);
};
function renderChatShell() {
  $("#lesChat").innerHTML = `
    <h2>💬 Hỏi đáp với AI</h2>
    <p class="hint">Hỏi tự do trong phạm vi bài này — như chat với gia sư.</p>
    <div id="chatBox"></div>
    <div class="chat-row">
      <input id="chatIn" maxlength="2000" placeholder="vd: ざるを得ない khác gì ないわけにはいかない?" autocomplete="off">
      <button class="btn-next" id="chatSend">Hỏi</button>
    </div>
    <p class="hint" id="chatHint"></p>`;
  $("#chatSend").onclick = sendChat;
  $("#chatIn").onkeydown = (e) => { if (e.key === "Enter") sendChat(); };
}
async function sendChat() {
  const inp = $("#chatIn"), hint = $("#chatHint"), box = $("#chatBox");
  const msg = inp.value.trim();
  if (!msg) return;
  inp.value = "";
  box.insertAdjacentHTML("beforeend", `<p class="chat-u">🧑‍🎓 ${escHtml(msg)}</p>`);
  hint.textContent = "🤖 AI đang nghĩ…";
  try {
    const r = await fetch("/api/lesson/chat", { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: myToken(), lesson_id: lesId, message: msg }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_vi || "Lỗi, thử lại sau.");
    box.insertAdjacentHTML("beforeend",
      `<p class="chat-a">🤖 ${escHtml(j.text)}<br><small>${j.fallback ? "⚠️ AI chưa sẵn sàng — câu trả lời dự phòng, đối chiếu bài giảng nhé." : "⚠️ AI giải thích (có thể sai, đối chiếu bài giảng nhé)."}</small></p>`);
    hint.textContent = "";
  } catch (e) { hint.textContent = e.message; }
  box.scrollTop = box.scrollHeight;
}
async function submitHomework(lessonId) {
  const err = $("#hwErr"), btn = $("#hwSubmit");
  err.hidden = true;
  const answers = lesHw.map((_, i) => {
    const c = document.querySelector(`input[name="hw${i}"]:checked`);
    return c ? Number(c.value) : null;
  });
  btn.disabled = true;
  try {
    const r = await fetch("/api/lesson/homework", { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: myToken(), lesson_id: lessonId, question_ids: lesHw.map((q) => q.id), answers }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_vi || "Lỗi, thử lại sau.");
    lesHw.forEach((q, i) => {
      const exp = document.querySelector(`.hw-q[data-i="${i}"] .hw-exp`);
      if (!exp) return;
      exp.hidden = false;
      if (j.perQuestion[i] === null || j.perQuestion[i] === undefined) {
        exp.textContent = "⚠️ Câu này bị lỗi dữ liệu, đã bỏ qua khi chấm.";
        return;
      }
      const right = q.choices[j.answers[i]];
      exp.innerHTML = j.perQuestion[i] ? "✅ Đúng!" : `❌ Sai — đáp án: <b>${right}</b>. ${j.explanations[i] || ""}`;
    });
    $("#hwResult").innerHTML = `<div class="card fun-card"><h2>📊 ${j.score}/${j.total}</h2>
      <p class="hint">${j.score === j.total ? "Tuyệt đối! 🎉" : j.score / j.total >= 0.7 ? "Khá lắm, chữa kỹ câu sai nhé!" : "Chưa vững — đọc lại bài giảng rồi hỏi AI nhé."}</p>
      ${j.unlocked_next ? `<p class="hint">🔓 Đã mở buổi tiếp theo!</p>` : ""}</div>`;
  } catch (e) { err.textContent = e.message; err.hidden = false; }
  btn.disabled = false;
}
async function renderBoard() {
  const box = $("#board");
  const level = levelBySeg.levelSegBoard || "n2";
  const hint = $("#boardHint");
  if (hint) hint.textContent = `Chỉ tính bài thi thật ${level === "n1" ? "N1 (104 câu)" : "N2 (107 câu)"} · điểm cao nhất thắng, bằng điểm thì ai nhanh hơn thắng.`;
  box.innerHTML = `<p class="board-empty">⏳ Đang tải bảng…</p>`;
  try {
    const tok = myToken();
    const r = await fetch(`/api/leaderboard?limit=10&mode=exam&level=${level}${tok ? `&token=${encodeURIComponent(tok)}` : ""}`);
    if (r.status === 503) { box.innerHTML = `<p class="board-empty">Database chưa bật.<br>Báo admin nhé.</p>`; return; }
    const j = await r.json();
    box.innerHTML = boardHtml(j.top || [], j.myRank || null);
  } catch { box.innerHTML = `<p class="board-empty">📡 Mất mạng rồi — bấm "Xem lại bảng" để thử lại.</p>`; }
}
async function postScore(p) {
  const r = await fetch("/api/scores", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status, msg: j.error_vi || "Lỗi, thử lại sau." };
  return j;
}
function checkPending() {
  const p = store.get("n2_pending", null);
  if (!p || !myToken()) return;
  const box = $("#mock");
  if (!box) return;
  box.innerHTML = `<div class="card"><p><b>📝 Còn 1 bài chưa nộp</b> (${p.score}/${p.total})</p>
    <div class="q-actions"><button class="btn-next" id="retryBtn">Nộp lại</button></div>
    <p class="hint" id="retryErr"></p></div>`;
  box.querySelector("#retryBtn").onclick = async () => {
    try {
      const j = await postScore({ token: myToken(), ...p });
      store.set("n2_pending", null);
      showTab("board");
      void j;
    } catch (e) { box.querySelector("#retryErr").textContent = (e && e.msg) || "Mất mạng, thử lại sau."; }
  };
}

$("#startBtn").onclick = startQuiz;
$("#mockBtn").onclick = startMock;
$("#examBtn").onclick = startExam;
$("#boardReload").onclick = renderBoard;
$("#lopReload").onclick = renderLop;
$("#lesBack").onclick = () => showTab("lop");
$("#regBtn").onclick = register;
$("#loginBtn").onclick = login;
function doLogout() { localStorage.removeItem("n2_token"); localStorage.removeItem("n2_name"); boot(); }
function pfMsg(ok, text) {
  const e = $("#pfErr"), o = $("#pfOk");
  e.hidden = !(!ok && text); e.textContent = (!ok && text) || "";
  o.hidden = !(ok && text); o.textContent = (ok && text) || "";
}
async function loadProfile() {
  pfMsg(false, "");
  try {
    const r = await fetch(`/api/me?token=${encodeURIComponent(myToken())}`);
    if (r.status === 401) { doLogout(); return; }
    const j = await r.json();
    $("#pfUser").textContent = j.username;
    $("#pfNick").value = j.nickname || "";
  } catch { pfMsg(false, "📡 Mất mạng rồi — thử lại sau."); }
}
async function saveNickname() {
  const nick = $("#pfNick").value.trim();
  if (nick.length < 2) { pfMsg(false, "Nickname ít nhất 2 ký tự."); return; }
  pfMsg(false, "");
  try {
    const r = await fetch("/api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: myToken(), nickname: nick }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      store.set("n2_name", j.nickname); $("#whoName").textContent = j.nickname;
      pfMsg(true, "Đã lưu nickname mới! 🎉");
    } else pfMsg(false, j.error_vi || "Lỗi, thử lại sau.");
  } catch { pfMsg(false, "📡 Mất mạng rồi — thử lại sau."); }
}
async function changePassword() {
  const cur = $("#pfCur").value, nw = $("#pfNew").value;
  if (nw.length < 4) { pfMsg(false, "Mật khẩu mới ít nhất 4 ký tự."); return; }
  pfMsg(false, "");
  try {
    const r = await fetch("/api/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: myToken(), current_password: cur, new_password: nw }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { $("#pfCur").value = ""; $("#pfNew").value = ""; pfMsg(true, "Đổi mật khẩu xong! 🔐"); }
    else pfMsg(false, j.error_vi || "Lỗi, thử lại sau.");
  } catch { pfMsg(false, "📡 Mất mạng rồi — thử lại sau."); }
}
$("#profileBtn").onclick = () => { showTab("profile"); loadProfile(); };
$("#pfSaveNick").onclick = saveNickname;
$("#pfSavePw").onclick = changePassword;
$("#pfBack").onclick = () => showTab("luyen");
$("#logoutBtn").onclick = doLogout;
$("#resetBtn").onclick = () => { localStorage.removeItem("xp"); localStorage.removeItem("hist"); renderXp(); renderProgress(); };
boot();
