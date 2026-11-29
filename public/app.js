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
$$(".bottomnav button").forEach((b) => b.onclick = () => {
  stopTimer();
  $$(".bottomnav button").forEach((x) => x.classList.remove("active"));
  b.classList.add("active");
  ["luyen", "mock", "srs"].forEach((t) => $("#tab-" + t).hidden = t !== b.dataset.tab);
  if (b.dataset.tab === "srs") renderProgress();
});

// Section picker
let section = "all";
$$(".seg button").forEach((b) => b.onclick = () => {
  $$(".seg button").forEach((x) => x.classList.remove("on"));
  b.classList.add("on"); section = b.dataset.sec;
});

let timer = null;
function stopTimer() { if (timer) clearInterval(timer); timer = null; }

async function fetchQuiz(sec, n) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`/api/quiz?section=${sec}&n=${n}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error("http " + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
const netErr = (box, retry) => {
  box.innerHTML = `<div class="net-err">📡 Mất mạng rồi!<br>Bạn kiểm tra mạng rồi bấm lại nhé.<br><button>Bấm để thử lại</button></div>`;
  box.querySelector("button").onclick = retry;
};
const KEYS = ["A", "B", "C", "D"];
const SEC_LABEL = { vocab: "🈷️ Từ vựng", grammar: "🧩 Ngữ pháp" };

// ---- LUYỆN: 1 câu / màn, feedback ngay, auto-next ----
async function startQuiz() {
  stopTimer();
  const box = $("#quiz");
  box.innerHTML = `<div class="card"><p>⏳ Đang lấy câu hỏi…</p></div>`;
  let qs;
  try { qs = await fetchQuiz(section, 10); }
  catch { netErr(box, startQuiz); return; }
  if (!qs.length) { box.innerHTML = `<div class="card"><p>Hết câu hỏi mất rồi 😅</p></div>`; return; }

  let idx = 0, score = 0, timeLeft = 30, locked = false;
  box.innerHTML = `<div class="card">
    <div class="q-top"><span class="q-count" id="qc"></span><span class="timer" id="t"></span></div>
    <div class="progress"><div id="pf"></div></div>
    <div id="q"></div></div>`;
  const tEl = box.querySelector("#t"), qEl = box.querySelector("#q"),
        qc = box.querySelector("#qc"), pf = box.querySelector("#pf");

  const tick = () => {
    timeLeft--;
    drawTimer();
    if (timeLeft <= 0) answer(null);
  };
  const drawTimer = () => {
    tEl.textContent = `⏱ Còn ${timeLeft}s`;
    tEl.classList.toggle("urgent", timeLeft <= 5);
  };
  timer = setInterval(tick, 1000);

  function show() {
    locked = false; timeLeft = 30; drawTimer();
    const q = qs[idx];
    qc.textContent = `Câu ${idx + 1}/${qs.length}`;
    pf.style.width = (idx / qs.length * 100) + "%";
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${q.section === "vocab" ? "Từ vựng" : "Ngữ pháp"}</span>${q.stem}</p>` +
      q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="key">${KEYS[i]}</span><span>${c}</span></button>`).join("") +
      `<div class="exp" id="exp" aria-live="polite"></div>
       <div class="q-actions"><button class="btn-skip" id="skip">⏭ Bỏ qua</button></div>`;
    qEl.querySelectorAll(".choice").forEach((b) => b.onclick = () => answer(Number(b.dataset.i)));
    qEl.querySelector("#skip").onclick = () => answer(null, true);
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
  try { qs = await fetchQuiz("all", 20); }
  catch { netErr(box, startMock); return; }

  let idx = 0, timeLeft = 600;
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
    qEl.innerHTML = `<p class="q"><span class="sec-tag">${q.section === "vocab" ? "Từ vựng" : "Ngữ pháp"}</span>${q.stem}</p>` +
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
  }

  function finish() {
    stopTimer();
    let score = 0;
    const rows = qs.map((q, i) => {
      const ok = picks[i] === q.answer;
      if (ok) score++;
      return { q, pick: picks[i], ok };
    });
    const pct = Math.round(score / qs.length * 100);
    const pass = pct >= 60;
    const st = xp();
    if (pass) { st.vocab += 20; st.streak += 1; store.set("xp", st); renderXp(); xpFloat("+20 XP 🎉"); buzz(true); }
    else buzz(false);
    mpf.style.width = "100%"; tEl.textContent = timeLeft <= 0 ? "Hết giờ!" : "Đã nộp!";
    qEl.innerHTML = `<div class="result"><p class="big">${pass ? "🏆" : "📝"}</p>
      <h3>${timeLeft <= 0 ? "Hết giờ! " : ""}Bạn đúng ${score}/${qs.length} (${pct}%)</h3>
      <p class="hint">${pass ? "Đạt mock mini! Thưởng +20 XP 🎉" : "Chưa đạt 60% — ôn tiếp nhé 💪"}</p></div>` +
      rows.map((r, i) => `<div class="exp show ${r.ok ? "ok" : "ng"}">Câu ${i + 1}: ${r.ok ? "✅ Đúng" : `❌ Sai — đáp án: <b>${r.q.choices[r.q.answer]}</b>`}<br>${r.q.explanation_vi}</div>`).join("") +
      `<div class="q-actions"><button class="btn-next" id="magain">Thi lại</button></div>`;
    qEl.querySelector("#magain").onclick = startMock;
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
}

$("#startBtn").onclick = startQuiz;
$("#mockBtn").onclick = startMock;
$("#resetBtn").onclick = () => { localStorage.removeItem("xp"); localStorage.removeItem("hist"); renderXp(); renderProgress(); };
renderXp();
