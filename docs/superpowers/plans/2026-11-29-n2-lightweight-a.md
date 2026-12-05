# N2 Lightweight (hướng A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa app N2 hiện có lên đủ 4 kỹ năng chuẩn với AI/audio local mà vẫn chạy được trên máy 8GB RAM bằng 1 `docker-compose up`.

**Architecture:** Giữ nguyên Node + Postgres, thêm pgvector trong cùng container DB; Ollama và VOICEVOX là 2 service phụ gọi qua HTTP có mock/fallback; audio lưu volume local sau interface `storage/`; sinh đề hàng loạt bằng script có sẵn, không daemon.

**Tech Stack:** Node 20 + TypeScript (tsx), Postgres 16 + pgvector, Ollama `qwen3:4b-instruct-q4_K_M` + `nomic-embed-text`, VOICEVOX 1 speaker, FFmpeg, Kuromoji (giữ), vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-n2-lightweight-design.md`

## Global Constraints

- Vài người dùng, máy yếu → không thêm service ngoài 4 container: `db`, `n2-app`, `ollama`, `voicevox`.
- Offline-first: không phụ thuộc API trả phí; mọi gọi Ollama/VOICEVOX phải có fallback khi service tắt.
- Chính xác > phong phú: đề chuẩn OpenJLPT/seed duyệt là chính; Qwen3 chỉ giải thích + biến thể, mọi câu mới phải qua validate + dedup.
- Hanabira: chỉ lấy tên mẫu ngữ pháp, ví dụ/giải thích tự viết (không import nguyên văn).
- Nghe: đơn câu 1 giọng + hội thoại 2 giọng (mỗi người 1 VOICEVOX speaker khác nhau, tốc độ 0.95–1.0).
- Không thêm Java/Kafka/Valkey/MinIO/Sudachi/BGE-M3 khi chưa duyệt.

## Review Focus

- Câu AI sinh ra nhưng đáp án sai (giải thích mâu thuẫn đáp án) — người học thuộc sai kiến thức.
- Audio hỏng/rỗng nhưng `audio_url` vẫn có — người học bấm nghe không ra tiếng.
- Trùng câu qua paraphrase mà hash không bắt được — đề thi bị lặp ý.
- Seed reading thiếu `passage` / listening thiếu `transcript` lọt qua import — crash phòng thi.
- Ollama/VOICEVOX tắt mà API treo lâu — UX đứng hình thay vì fallback rõ ràng.

---

### Task 1: DB pgvector + bảng questions + storage local

**Files:**
- Modify: `db/init.sql`
- Create: `lib/storage.ts`
- Test: `tests/storage-pgvector.test.ts`
- Modify: `docker-compose.yml`

**Interfaces:**
- Consumes: `db/init.sql` hiện có (users, sessions, scores, progress); `Question` từ `lib/questions.ts`.
- Produces: `initQuestionsTable(pool: Pool) -> Promise<void>` (tạo extension + bảng nếu chưa có); `saveAudioFile(name: string, bytes: Buffer) -> Promise<string>` trả về `/audio/<name>`; `audioFilePath(urlPath: string) -> string` map sang `data/audio/`.

- [ ] **Step 1: Write the failing test** — `tests/storage-pgvector.test.ts` assert: `initQuestionsTable` tạo được bảng `questions(id text pk, level text, section text, qtype text, stem text, choices jsonb, answer int, explanation_vi text, tags text[], passage text, mondai text, audio_url text, transcript text, embedding vector(768), stem_hash text unique)`; `saveAudioFile` ghi file vào `data/audio/` và trả path `/audio/...`; stem trùng (sau chuẩn hoá) bị từ chối. Dùng pg-mem hoặc mock Pool, không cần DB thật.
- [ ] **Step 2: Run test to verify it fails** — Run: `npx vitest run tests/storage-pgvector.test.ts` — Expected: FAIL (module/migration chưa có).
- [ ] **Step 3: Implement migration trong `db/init.sql`** — thêm `create extension if not exists vector;` + bảng `questions` như trên (embedding cho phép NULL giai đoạn đầu để máy yếu chạy không cần embed toàn bộ).
- [ ] **Step 4: Implement `lib/storage.ts`** — `saveAudioFile` (mkdir `data/audio`, tên file sanitize `[a-z0-9-]+\.mp3`, chặn path traversal), `audioFilePath`, `initQuestionsTable`. Chỉ dùng `node:fs`, `node:path`, `pg`.
- [ ] **Step 5: Cập nhật `docker-compose.yml`** — db dùng image `pgvector/pgvector:pg16`, mount `./data/audio:/audio-cache` nếu cần; giữ 4 service tối đa.
- [ ] **Step 6: Run test to verify it passes** — Run: `npx vitest run tests/storage-pgvector.test.ts` — Expected: PASS.
- [ ] **Step 7: Commit** — `git add db/init.sql lib/storage.ts tests/storage-pgvector.test.ts docker-compose.yml && git commit -m "feat: pgvector questions table and local audio storage"`

### Task 2: Mở rộng pipeline seed + QA 4 kỹ năng

**Files:**
- Create: `lib/dedup.ts`
- Modify: `scripts/import-seed.mjs` (import từ `lib/dedup.ts`)
- Modify: `lib/questions.ts` (giữ nguyên shape, chỉ thêm helper nếu cần)
- Test: `tests/import-coverage.test.ts` (+ `tests/dedup.test.ts` cho Review Focus #3)
- Modify: `data/seed-n2-phase1.json` (không sửa câu cũ, chỉ append qua script)

**Interfaces:**
- Consumes: `validateQuestion` từ `lib/questions.ts`; `NEED = {vocab:30, grammar:21, reading:24, listening:32}`.
- Produces: `lib/dedup.ts` export `normalizeStem(s: string) -> string` (trim, collapse space, lower-case phần latin, giữ nguyên kana/kanji); `stemHash(s: string) -> string` (sha1 của normalize); coverage report `{need, have}` cho 4 section.

- [ ] **Step 1: Write the failing test** — `tests/import-coverage.test.ts`: seed mini gồm 1 câu reading thiếu `passage` và 1 cặp listening trùng stem khác khoảng trắng phải bị loại; coverage tính đúng 4 section theo NEED; `stemHash` ổn định với input tương đương.
- [ ] **Step 2: Run test to verify it fails** — Run: `npx vitest run tests/import-coverage.test.ts tests/dedup.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `normalizeStem` + `stemHash` trong `lib/dedup.ts`** (script `import-seed.mjs` import lại từ đây), áp dụng dedup kép: hash chuẩn hoá + giữ check trùng tuyệt đối cũ.
- [ ] **Step 4: Siết QA theo design** — reading bắt buộc `passage`, listening bắt buộc `transcript` (Review Focus #4); grammar có tag `hanabira:<ten-mau>` thì cho qua mà không yêu cầu trích nguyên văn; choices vẫn phải 4 chuỗi phân biệt.
- [ ] **Step 5: Run test to verify it passes** — Run: `npx vitest run tests/import-coverage.test.ts tests/dedup.test.ts tests/seed.test.ts` — Expected: PASS (seed cũ không vỡ).
- [ ] **Step 6: Commit** — `git add lib/dedup.ts scripts/import-seed.mjs tests/import-coverage.test.ts tests/dedup.test.ts && git commit -m "feat: seed QA for 4 N2 sections with normalized dedup"`

### Task 3: Ollama giải thích + biến thể + embedding chống trùng paraphrase

**Files:**
- Create: `lib/ai.ts`
- Test: `tests/ai.test.ts`

**Interfaces:**
- Consumes: `Question` từ `lib/questions.ts`; `stemHash` từ `lib/dedup.ts` (Task 2); bảng `questions.embedding` từ Task 1.
- Produces: `explainAnswer(q: Question) -> Promise<string>` (fallback: `q.explanation_vi` khi Ollama tắt, timeout 8s); `isParaphraseDuplicate(a: string, b: string) -> Promise<boolean>` (cosine similarity embedding qua Ollama `nomic-embed-text`, ngưỡng 0.93, fallback false khi không có embedding); `generateVariant(q: Question) -> Promise<Question>` (giữ `answer` đúng, chỉ đổi cách diễn đạt stem).

- [ ] **Step 1: Write the failing test** — `tests/ai.test.ts` với fetch mock: khi Ollama trả embedding gần giống nhau (cosine > 0.93) thì `isParaphraseDuplicate` true; khi Ollama timeout/tắt thì `explainAnswer` trả fallback đúng `explanation_vi` trong < 9s; `generateVariant` giữ nguyên `answer` và `choices` đủ 4.
- [ ] **Step 2: Run test to verify it fails** — Run: `npx vitest run tests/ai.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `lib/ai.ts`** — dùng `fetch` tới `OLLAMA_URL` (default `http://ollama:11434`), model lấy từ env `OLLAMA_MODEL` (default `qwen3:4b-instruct-q4_K_M`), embed model `EMBED_MODEL` (default `nomic-embed-text`); timeout 8s bằng AbortController; không bao giờ throw ra ngoài — luôn fallback.
- [ ] **Step 4: Run test to verify it passes** — Run: `npx vitest run tests/ai.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** — `git add lib/ai.ts tests/ai.test.ts && git commit -m "feat: ollama explain, variant and paraphrase guard with fallback"`

### Task 4: Audio hội thoại VOICEVOX đa giọng + FFmpeg

**Files:**
- Create: `lib/audio.ts`
- Test: `tests/audio.test.ts`
- Modify: `server.js` (thêm route phục vụ `/audio/*` + API tạo audio)

**Interfaces:**
- Consumes: `saveAudioFile` từ `lib/storage.ts`; `validateQuestion` (listening cần `transcript`).
- Produces: `synthesizeListening(text: string, opts?: {speed?: number}) -> Promise<string>` (đơn câu, 1 giọng, có cache); `synthesizeDialogue(turns: {speaker: string; text: string}[], opts?: {speed?: number}) -> Promise<string>` trả `/audio/<hash>.mp3` — mỗi `speaker` map sang 1 VOICEVOX speaker id khác nhau (qua `VOICEVOX_SPEAKERS`, vd `A=1,B=3`), ghép các đoạn bằng FFmpeg concat, cache theo sha1 toàn bộ turns; route `GET /audio/:file` (chỉ `.mp3`, chặn traversal); `POST /api/audio` body `{transcript}` hoặc `{turns}` → `{audio_url}`.

- [ ] **Step 1: Write the failing test** — `tests/audio.test.ts` với VOICEVOX mock: cùng transcript gọi 2 lần chỉ synthesize 1 lần (cache hit); transcript rỗng bị từ chối; `synthesizeDialogue` với 2 speaker gọi VOICEVOX đúng 2 speaker id khác nhau và file ghép non-empty; file trả về bắt đầu bằng header MP3/OGG hợp lệ.
- [ ] **Step 2: Run test to verify it fails** — Run: `npx vitest run tests/audio.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `lib/audio.ts`** — gọi `VOICEVOX_URL` (default `http://voicevox:50021`), speaker đơn từ env `VOICEVOX_SPEAKER` (default `1`), map hội thoại từ env `VOICEVOX_SPEAKERS` (default `A=1,B=3`), speed default `0.97`; mỗi turn gọi `audio_query` rồi `synthesis` với speaker tương ứng, ghép bằng FFmpeg concat (`ffmpeg -i ... -filter_complex concat`); lưu qua `saveAudioFile`; mọi lỗi → throw `Error("audio unavailable")` để route trả 503 JSON tiếng Việt.
- [ ] **Step 4: Đấu route vào `server.js`** — `GET /audio/*` với content-type `audio/mpeg`, `POST /api/audio` nhận `{transcript}` (đơn giọng) hoặc `{turns}` (hội thoại đa giọng) rồi gọi hàm tương ứng.
- [ ] **Step 5: Run test to verify it passes** — Run: `npx vitest run tests/audio.test.ts tests/listening.test.ts` — Expected: PASS.
- [ ] **Step 6: Commit** — `git add lib/audio.ts tests/audio.test.ts server.js && git commit -m "feat: voicevox multi-voice dialogue audio with local cache"`

### Task 5: Docker 4 service + đấu phòng thi full-format

**Files:**
- Modify: `docker-compose.yml`
- Create: `docs/superpowers/specs/2026-11-29-n2-lightweight-verify.md` (checklist chạy tay)
- Test: `tests/exam.test.ts` (mở rộng, không sửa assertion cũ)

**Interfaces:**
- Consumes: `buildFullPaper`, `gradeExam` từ `lib/exam.ts`; mọi helper từ Task 1–4.
- Produces: `docker compose up --build` chạy 4 service; `GET /api/exam` coverage đủ 4 section khi seed đủ; checklist verify tay.

- [ ] **Step 1: Write the failing test** — mở rộng `tests/exam.test.ts`: khi pool đủ quota N2_FULL (30/21/24/32) thì `buildFullPaper` trả đủ số câu mỗi section; khi thiếu listening thì part listening rỗng và `gradeExam(...).complete === false`.
- [ ] **Step 2: Run test to verify it fails** — Run: `npx vitest run tests/exam.test.ts` — Expected: FAIL (thiếu coverage case mới).
- [ ] **Step 3: Hoàn thiện `docker-compose.yml`** — 4 service `db` (pgvector/pg16), `n2-app`, `ollama`, `voicevox`; `n2-app` có `ffmpeg` trong image; env mẫu vào `.env.example` (`OLLAMA_MODEL`, `EMBED_MODEL`, `VOICEVOX_SPEAKER`, `VOICEVOX_SPEAKERS`, `VOICEVOX_URL`, `OLLAMA_URL`).
- [ ] **Step 4: Viết checklist verify** — `verify.md` ghi: lệnh pull model lần đầu (`ollama pull qwen3:4b-instruct-q4_K_M nomic-embed-text`), `docker compose up --build`, `npx vitest run`, `node scripts/import-seed.mjs --help`, mở `/api/exam` kiểm tra coverage.
- [ ] **Step 5: Run full suite** — Run: `npx vitest run` — Expected: PASS toàn bộ.
- [ ] **Step 6: Commit** — `git add docker-compose.yml .env.example tests/exam.test.ts docs/superpowers/specs/2026-11-29-n2-lightweight-verify.md && git commit -m "feat: 4-service compose and full-format exam wiring"`
