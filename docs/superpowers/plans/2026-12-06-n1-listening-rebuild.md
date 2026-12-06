# N1 Listening Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the N1 listening bank's short items with long, trap-rich passages covering all 5 real-exam mondai.

**Architecture:** Purge-then-author directly on `data/seed-n1-listening.json` (loaded verbatim by `server.js:22`): delete `li-k`/`li-s-easy`, audit the hard keepers, then hand-author new dialogue batches per mondai until every `N1_LISTENING` quota (`lib/exam.ts:50-52`) can be filled with transcripts ≥200 chars.

**Tech Stack:** Node.js scripts + JSON seed files, vitest (`tests/n1-listening.test.ts`, `tests/exam-n1.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-06-n1-listening-rebuild-design.md`

## Global Constraints

- Schema unchanged: every item keeps `id/level/section/qtype/mondai/stem/choices/answer/transcript/audio_url/explanation_vi/tags`, 4 distinct choices, `audio_url: null`.
- New ids must not collide with existing `li-*` ids; purge is done by a filter script, never by hand-editing individual rows.
- Reading bank (`data/seed-n1-reading.json`, 2000 items) is untouched in every task.
- Existing tests must stay green; `N1_LISTENING` quotas in `lib/exam.ts` are not modified.

## Review Focus

- A new item whose answer is stated verbatim in one transcript line (no inference needed) — a reasonable learner expects every correct choice to require combining ≥2 lines or an inference step.
- A trap choice that is obviously off-topic instead of plausibly echoing the transcript — distractors must reuse transcript wording/numbers with one decisive detail changed.
- Duplicate stems or near-duplicate transcripts after authoring — `import-seed.mjs` dedups on stem, so near-dupes silently drop at import.
- A mondai label that doesn't match the item shape (e.g. single-speaker filed as 統合理解) — the exam builder trusts the label.
- A transcript that reads as stitched Tanaka sentences rather than one coherent situation — each passage must hold a single scene with consistent speakers and a mid-course change of mind.

---

### Task 1: Purge short items and fix the test allowlist

**Files:**
- Modify: `data/seed-n1-listening.json`
- Modify: `tests/n1-listening.test.ts:12`
- Test: `tests/n1-listening.test.ts`

**Interfaces:**
- Consumes: current seed (201 items: 即時応答 83, 聞き取り 80, 課題理解 19, ポイント理解 19; 概要理解 0, 統合理解-listening 0).
- Produces: pruned seed containing only keeper ids (`li-t*`, `li-d*`, `li-e*`, `li-g*`, `li-h*` minus audit rejects); exact keeper id list recorded in the commit message for Task 2.

- [ ] **Step 1: Write the failing test** — extend `tests/n1-listening.test.ts:12` allowlist to the 5 real mondai (`課題理解, ポイント理解, 概要理解, 即時応答, 統合理解`, dropping generic `聞き取り`) and assert every item's transcript is ≥200 chars. Run it: `npx vitest run tests/n1-listening.test.ts`. Expected: FAIL (191/201 transcripts are <200 chars).
- [ ] **Step 2: Write a purge script** `scripts/prune-n1-listening.mjs` that loads `data/seed-n1-listening.json`, drops every item with mondai `聞き取り` and every `即時応答` item whose id starts with `li-s` (the 60 easy greetings), keeps the rest, and writes the file back with a console count of kept vs dropped.
- [ ] **Step 3: Run the purge** with `node scripts/prune-n1-listening.mjs` and confirm output counts (expect ~80 聞き取り + ~59 `li-s` dropped, ~60 keepers remain).
- [ ] **Step 4: Run tests** `npx vitest run tests/n1-listening.test.ts tests/listening.test.ts`. Expected: mondai-allowlist assertion PASSES on keepers; transcript-length assertion still FAILS (keepers include short dialogues) — that failure is the entry gate for Tasks 3–6, record the failing count in the commit message.
- [ ] **Step 5: Commit** the purge + test change (keep the failing-length assertion; it must go green only after authoring is done).

```bash
git add scripts/prune-n1-listening.mjs data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): purge short N1 items, require 5 real mondai"
```

### Task 2: Audit the keepers (trap quality + difficulty tags)

**Files:**
- Modify: `data/seed-n1-listening.json` (retag only, no deletions)
- Test: `tests/n1-listening.test.ts` (add tag assertion)

**Interfaces:**
- Consumes: keeper id list from Task 1.
- Produces: every keeper carries a `diff:hard|diff:medium` tag and, for dialogue items, a `trap:<type>` tag (`trap:verbatim` | `trap:change-of-mind` | `trap:numbers`); rejects (bẫy lộ, đáp án nguyên văn 1 dòng) are listed in the commit message and removed.

- [ ] **Step 1: Write the failing test** — assert every keeper with mondai 課題理解/ポイント理解 has a `trap:*` tag and a `diff:*` tag. Run: `npx vitest run tests/n1-listening.test.ts`. Expected: FAIL (current tags are only `dialogue`, `bank:curated`, `gloss:vi`).
- [ ] **Step 2: Audit each keeper** against the Review Focus line 1 (answer must need ≥2 lines or inference); delete or rewrite rejects, tag the rest.
- [ ] **Step 3: Run tests.** Expected: PASS for the tag assertion (length assertion from Task 1 still fails — expected).
- [ ] **Step 4: Commit** the retag.

```bash
git add data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): audit keepers, tag traps and difficulty"
```

### Task 3: Author 課題理解 batch (target: 20 total in bank)

**Files:**
- Modify: `data/seed-n1-listening.json` (append only, ids `li-kd1…`)
- Test: `tests/n1-listening.test.ts`

**Interfaces:**
- Consumes: keeper list + trap taxonomy from Task 2.
- Produces: ≥20 課題理解 items total, each transcript 300–500 chars / 8–12 turns, ending with an explicit decision; trap pattern is `trap:change-of-mind` (an early-agreed option abandoned in the last 2 turns).

- [ ] **Step 1: Write the failing test** — assert count of 課題理解 items with transcript ≥300 chars is ≥20. Expected: FAIL (currently ~19 keepers, most <300 chars).
- [ ] **Step 2: Author the shortfall** as hand-written dialogues: two speakers, a concrete task (schedule/booking/order), one option agreed then overturned near the end; question asks for the final decision; 3 distractors echo abandoned options verbatim.
- [ ] **Step 3: Validate** via `node scripts/import-seed.mjs data/seed-n1-listening.json` (dry run, no `--apply`): zero `trùng stem`, zero `choices trùng nhau`, zero `thiếu transcript`.
- [ ] **Step 4: Run tests.** Expected: PASS for the 課題理解 count (overall length assertion may still fail until Task 6 — record remaining gap).
- [ ] **Step 5: Commit.**

```bash
git add data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): add kadai-rikai long dialogues with change-of-mind traps"
```

### Task 4: Author ポイント理解 batch (target: 20 total in bank)

**Files:**
- Modify: `data/seed-n1-listening.json` (append only, ids `li-pd1…`)
- Test: `tests/n1-listening.test.ts`

**Interfaces:**
- Consumes: same conventions as Task 3.
- Produces: ≥20 ポイント理解 items total, transcript 300–500 chars; question asks for the speaker's point/proposal/reason (`trap:verbatim` — correct choice paraphrases, wrong choices quote the transcript but invert the conclusion).

- [ ] **Step 1: Write the failing test** — assert count of ポイント理解 items with transcript ≥300 chars is ≥20. Expected: FAIL.
- [ ] **Step 2: Author the shortfall** — opinion/explanation dialogues (cause analysis, proposal adoption); the point is never stated as a single quotable sentence.
- [ ] **Step 3: Validate** with the import-seed dry run (same zero-error bar as Task 3).
- [ ] **Step 4: Run tests.** Expected: PASS for the ポイント理解 count.
- [ ] **Step 5: Commit.**

```bash
git add data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): add point-rikai dialogues with paraphrase traps"
```

### Task 5: Author 概要理解 batch (from zero; target: 15)

**Files:**
- Modify: `data/seed-n1-listening.json` (append only, ids `li-gy1…`)
- Test: `tests/n1-listening.test.ts`

**Interfaces:**
- Consumes: same conventions as Task 3.
- Produces: ≥15 概要理解 items: single-speaker monologues (announcement/talk, 300–450 chars), question asks for the gist; distractors are true details that are not the main point.

**Quota note:** `N1_LISTENING` needs 概要理解 5 per paper (`lib/exam.ts:51`); 15 gives 3 full papers without repetition.

- [ ] **Step 1: Write the failing test** — assert ≥15 概要理解 items with transcript ≥300 chars. Expected: FAIL (0 exist).
- [ ] **Step 2: Author 15 monologues** — one speaker, one topic, 2–3 supporting details; correct choice summarizes the whole, distractors each match one detail sentence.
- [ ] **Step 3: Validate** with the import-seed dry run.
- [ ] **Step 4: Run tests.** Expected: PASS for the 概要理解 count.
- [ ] **Step 5: Commit.**

```bash
git add data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): add gaiyou-rikai monologues"
```

### Task 6: Author 統合理解 listening batch (from zero; target: 12)

**Files:**
- Modify: `data/seed-n1-listening.json` (append only, ids `li-tg1…`)
- Test: `tests/n1-listening.test.ts`

**Interfaces:**
- Consumes: same conventions as Task 3.
- Produces: ≥12 統合理解 items: two-speaker dialogues reacting to cited information (a number/result/rule quoted mid-dialogue), 350–500 chars; answering requires combining the cited info with the speakers' conclusion.

**Quota note:** needs 4 per paper; 12 gives 3 full papers without repetition.

- [ ] **Step 1: Write the failing test** — assert ≥12 listening 統合理解 items with transcript ≥300 chars. Expected: FAIL (0 exist).
- [ ] **Step 2: Author 12 dialogues** — speaker A cites data/a rule, speaker B draws the operational conclusion; distractors swap the numbers or attribute A's citation to B's conclusion.
- [ ] **Step 3: Validate** with the import-seed dry run.
- [ ] **Step 4: Run tests** `npx vitest run tests/n1-listening.test.ts`. Expected: PASS including the Task-1 transcript-length assertion (every bank item now ≥200 chars).
- [ ] **Step 5: Commit.**

```bash
git add data/seed-n1-listening.json tests/n1-listening.test.ts
git commit -m "feat(listening): add tougou-rikai dialogues with cited-info traps"
```

### Task 7: Trim 即時応答 to hard keepers and close the exam loop

**Files:**
- Modify: `data/seed-n1-listening.json` (keep best ~24 即時応答: all `li-t*` hard items + best of remainder; ids unchanged)
- Test: `tests/exam-n1.test.ts` (add real-seed quota test) — note this file currently builds synthetic banks only, so the new test is additive.

**Interfaces:**
- Consumes: full bank from Task 6.
- Produces: `buildN1Paper` over the REAL seed fills every `N1_LISTENING` quota exactly (課題理解 5, ポイント理解 6, 概要理解 5, 即時応答 14, 統合理解 4) with zero short transcripts.

- [ ] **Step 1: Write the failing test** in `tests/exam-n1.test.ts` — load `data/seed-n1-listening.json`, run `buildN1Paper` with synthetic vocab/grammar/reading fillers + the real listening seed, assert per-mondai listening counts equal the `N1_LISTENING` quota and every picked transcript is ≥200 chars. Expected: FAIL if 即時応答 keepers <14 or any mondai under quota.
- [ ] **Step 2: Trim/top-up 即時応答** — drop greeting-level items, keep keigo/refusal/phone/politeness traps; author replacements only for any shortfall below 14 quota × 2 papers (28 items).
- [ ] **Step 3: Run the full suite** `npx vitest run`. Expected: ALL GREEN.
- [ ] **Step 4: Commit.**

```bash
git add data/seed-n1-listening.json tests/exam-n1.test.ts
git commit -m "feat(listening): hard sokuji keepers, real-seed paper fills N1 quotas"
```
