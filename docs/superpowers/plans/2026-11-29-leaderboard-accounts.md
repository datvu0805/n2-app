# Leaderboard + Tài khoản đơn giản Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi người thi đăng ký nickname + PIN, bài mock nộp điểm lên bảng xếp hạng top 10 chung qua Supabase.

**Architecture:** Logic thuần (chuẩn hóa tên, validate, xếp hạng) nằm trong `lib/leaderboard.js` (plain JS ESM để cả `server.js` lẫn vitest dùng chung, không cần build). Thứ hạng chính do SQL `ORDER BY score DESC, duration_sec ASC, created_at ASC` quyết; `rankEntries` trong lib dùng cho test + fallback client. Server lazy-init Supabase từ ENV, thiếu ENV thì API điểm trả 503 rõ ràng.

**Tech Stack:** Node 22 (node:http thuần, ESM), `@supabase/supabase-js`, vitest, Docker compose.

**Spec:** `docs/superpowers/specs/2026-11-29-leaderboard-accounts-design.md` (+ mục "Quyết định bổ sung" cuối file).

## Global Constraints

- TypeScript strict cho code `lib/*.ts` hiện có; file mới `lib/leaderboard.js` là plain JS ESM để `server.js` import trực tiếp được.
- Phone-first (ui-ux-pro-max): layout 1 cột 360px, nút ≥44px, đáp án full-width, chữ câu hỏi ≥18px, tiếng Việt 1 động từ.
- Không nút chết: thiếu ENV Supabase thì ẩn form đăng ký/bảng, hiện dòng hướng dẫn thay vì nút bấm lỗi.
- Không commit key thật; `.env.example` mẫu, ENV qua docker-compose.
- Repo này không dùng git — các step "Commit" được thay bằng step "Verify" chạy test/server.
- Chỉ mock mini (20 câu/10 phút) được lên bảng.

## Review Focus

- 2 máy đăng ký trùng nickname cùng lúc: unique constraint DB + trả 409, người thua phải được báo "tên có người dùng rồi". Test ở Task 3 (mock Supabase error 409).
- Nộp điểm với token sai/hết hạn: trả 401, bài làm giữ trong máy + nút "Nộp lại". Test ở Task 5.
- Mất mạng lúc nộp điểm: giữ bài trong localStorage, hiện nút "Nộp lại", không mất bài. Test ở Task 5.
- Nickname chứa HTML (`<img onerror>`): render bảng phải escape, không `innerHTML` tên thô. Test ở Task 5.
- Nộp 2 lần (bấm đúp / hết giờ + bấm tay): client khóa nút sau lần đầu; server dedupe theo `client_attempt_id` unique. Test ở Task 3.

---

### Task 1: Shared logic `lib/leaderboard.js`

**Files:**
- Create: `lib/leaderboard.js`
- Test: `tests/leaderboard.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `normalizeNickname(s: string) -> string` (trim + lowercase + NFC), `validateNickname(s) -> {ok, error_vi?}`, `validatePin(s) -> {ok, error_vi?}`, `hashPin(pin, salt) -> string` (SHA-256 hex, node:crypto), `rankEntries(rows: {user, score, total, duration_sec, created_at}[]) -> ranked[]` (score desc → duration asc → created_at asc, cắt mỗi user 1 dòng tốt nhất), `escapeHtml(s) -> string`. Dùng cho Task 3 (server), Task 4–5 (client validate + render).

- [ ] **Step 1: Write the failing test**

```ts
// tests/leaderboard.test.ts
import { describe, it, expect } from "vitest";
import { normalizeNickname, validateNickname, validatePin, rankEntries, escapeHtml } from "../lib/leaderboard.js";
describe("leaderboard", () => {
  it("nickname '  Hùng ' normalizes to 'hùng'", () => {
    expect(normalizeNickname("  Hùng ")).toBe("hùng");
  });
  it("rejects empty nickname and 3-digit pin", () => {
    expect(validateNickname("   ").ok).toBe(false);
    expect(validatePin("123").ok).toBe(false);
    expect(validatePin("4821").ok).toBe(true);
  });
  it("ranks higher score first, faster time breaks ties", () => {
    const rows = [
      { user: "minh", score: 17, total: 20, duration_sec: 250, created_at: "2026-11-29T10:00:02Z" },
      { user: "lan", score: 17, total: 20, duration_sec: 222, created_at: "2026-11-29T10:00:01Z" },
      { user: "hung", score: 19, total: 20, duration_sec: 300, created_at: "2026-11-29T10:00:03Z" },
    ];
    expect(rankEntries(rows).map((r) => r.user)).toEqual(["hung", "lan", "minh"]);
  });
  it("escapes html in nicknames", () => {
    expect(escapeHtml('<img src=x onerror=1>')).not.toContain("<img");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/leaderboard.test.ts`
Expected: FAIL with "Cannot find module '../lib/leaderboard.js'"

- [ ] **Step 3: Implement 6 hàm trên trong `lib/leaderboard.js`** (ESM export; nickname 2–20 ký tự sau trim, cho chữ/số/cách/gạch dưới/gạch ngang; PIN 4–6 chữ số)

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/leaderboard.test.ts`
Expected: PASS (4 passed)

- [ ] **Step 5: Verify toàn bộ suite cũ không vỡ**

Run: `npx vitest run`
Expected: PASS toàn bộ

### Task 2: Supabase schema + ENV mẫu

**Files:**
- Modify: `supabase/schema.sql` (thêm bảng, giữ bảng `progress` cũ)
- Create: `.env.example`

**Interfaces:**
- Consumes: nothing.
- Produces: bảng `users(id uuid pk default gen_random_uuid(), nickname text, nickname_norm text unique, pin_hash text, created_at timestamptz)` + bảng `scores(id uuid pk, user_id uuid fk users, mode text default 'mock', score int, total int, duration_sec int, client_attempt_id text unique, created_at timestamptz)` + index `scores(mode, score desc)`. Dùng cho Task 3.

- [ ] **Step 1: Viết SQL mở rộng `supabase/schema.sql`** (giữ nguyên bảng progress; `nickname_norm` unique để chặn trùng không phân biệt hoa/thường; `client_attempt_id` unique để chống nộp đúp)

- [ ] **Step 2: Tạo `.env.example`** với `SUPABASE_URL=`, `SUPABASE_KEY=` (service_role, chỉ server dùng), `PIN_SALT=doi-moi-khi-deploy`, `ADMIN_CODE=doi-moi-khi-deploy`

- [ ] **Step 3: Verify bằng mắt** — mở file,确认 mỗi bảng có đúng cột trên, không xóa bảng progress cũ

- [ ] **Step 4: Ghi hướng dẫn tạo project vào cuối file plan này? Không — viết vào `supabase/README.md`**: 4 bước (tạo project free → SQL Editor dán schema.sql → Project Settings lấy URL + service_role key → điền vào `.env` / compose environment). Ngắn, không ảnh chụp màn hình.

### Task 3: API server (`server.js`)

**Files:**
- Modify: `server.js` (thêm endpoints, lazy Supabase client)
- Modify: `package.json` (thêm `@supabase/supabase-js`), `docker-compose.yml` (ENV + volume `./data:/app/data` nếu cần)

**Interfaces:**
- Consumes: `normalizeNickname/validateNickname/validatePin/hashPin` từ Task 1; ENV `SUPABASE_URL/KEY/PIN_SALT/ADMIN_CODE`.
- Produces: `POST /api/users {nickname, pin} -> 201 {token} | 409 {error_vi}`; `POST /api/scores {token, score, total, duration_sec, client_attempt_id} -> 200 {rank, top} | 401 | 503 khi thiếu ENV`; `GET /api/leaderboard?limit=10&token= -> {top[], myRank|null}` (top sắp xếp score desc, duration asc, created_at asc, mỗi user 1 dòng tốt nhất); `POST /api/admin/reset-pin {admin_code, nickname, new_pin} -> 200`. Dùng cho Task 4–5.

- [ ] **Step 1: Cài dependency**

Run: `npm install @supabase/supabase-js --no-audit --no-fund`
Expected: `package.json` có thêm dependency, `npm test` vẫn PASS

- [ ] **Step 2: Implement endpoints trong `server.js`** — parse JSON body (giới hạn 10KB), lazy-init Supabase (thiếu ENV → 503 `{error_vi: "Máy chủ chưa gắn Supabase, báo admin nhé"}`), PIN hash SHA-256 + `PIN_SALT`, token = `users.id` (uuid, đủ cho nhóm 3–4 người, không làm JWT), leaderboard query `.order('score', {ascending:false}).order('duration_sec').order('created_at').limit(200)` rồi map mỗi row thành `{user: row.nickname, score, total, duration_sec, created_at}` và gộp mỗi user 1 dòng bằng `rankEntries` Task 1 + cắt top 10 ở server

- [ ] **Step 3: Smoke test bằng curl với Supabase thật (sau khi user tạo project + gắn ENV)**

Run: `curl -s -X POST localhost:3000/api/users -H 'content-type: application/json' -d '{"nickname":"TestA","pin":"1234"}'` → 201 có token; POST lại nickname đó → 409; `curl -s 'localhost:3000/api/leaderboard?limit=10'` → 200 JSON
Expected: 201 → 409 → 200 theo đúng thứ tự

- [ ] **Step 4: Verify thiếu ENV không crash** — chạy server không ENV, `curl /api/leaderboard` → 503 JSON tiếng Việt, trang chủ `/` vẫn 200

### Task 4: UI đăng ký (màn đầu)

**Files:**
- Modify: `public/index.html` (thêm màn `#tab-user` + form), `public/styles.css` (style form + bảng), `public/app.js` (luồng token)

**Interfaces:**
- Consumes: `POST /api/users`, `validateNickname/validatePin` (port 2 hàm validate sang client hoặc fetch validate ở server rồi hiện lỗi — chọn: validate nhanh ở client bằng bản copy gọn, server vẫn validate lại).
- Produces: `localStorage n2_token + n2_name`; hàm `ensureUser()` chặn tab Luyện/Mock khi chưa đăng ký; banner tên ở topbar ("Chơi với tên Lan · Đổi tên").

- [ ] **Step 1: Thêm màn đăng ký mở app** — nếu chưa có token: hiện form 2 ô (Tên của bạn / PIN 4–6 số) + nút "Chơi"; validate rỗng/PIN ngay ở client; 409 từ server → "Tên này có người dùng rồi, chọn tên khác" + giữ nguyên PIN đã nhập

- [ ] **Step 2: Gắn tên vào topbar + nút "Đổi tên"** (xóa token local, về màn đăng ký; điểm cũ trên bảng vẫn giữ theo user_id)

- [ ] **Step 3: Verify thủ công** — mở `http://localhost:3000`, đăng ký tên mới → vào được tab Luyện; reload trang → không hỏi lại; mở ẩn danh (chưa đăng ký) → chỉ thấy màn đăng ký

### Task 5: Nộp điểm mock + bảng top 10 + xem lại đáp án

**Files:**
- Modify: `public/app.js` (submit flow, leaderboard render, retry queue), `public/index.html` (panel bảng + tab 🏆), `public/styles.css`

**Interfaces:**
- Consumes: `POST /api/scores`, `GET /api/leaderboard`, token Task 4; `escapeHtml` (port bản JS 10 dòng sang client).
- Produces: sau "Nộp bài" → gửi điểm + `duration_sec` thật (đo từ lúc bắt đầu mock) + `client_attempt_id` (uuid/random) → hiện điểm + top 10 (desktop panel cạnh, mobile dưới kết quả) + dòng "Bạn đứng thứ N" + nút "Xem lại từng câu" mở danh sách câu sai đủ 3 dòng (bạn chọn / đáp án đúng / vì sao).

- [ ] **Step 1: Gắn submit vào `finish()` của mock** — đo `duration_sec`, tạo `client_attempt_id` bằng `crypto.randomUUID()` (1 bài 1 id, retry gửi lại cùng id để server dedupe), gửi `POST /api/scores` 1 lần duy nhất (khóa nút Nộp bài ngay khi bấm); 401 → "Phiên hết hạn, đăng nhập lại" + giữ bài; 503/offline → lưu bài vào `localStorage n2_pending`, hiện nút "Nộp lại" (retry gửi `n2_pending` rồi xóa)

- [ ] **Step 2: Render bảng top 10** — `GET /api/leaderboard?limit=10&token=`, huy chương 🥇🥈🥉 cho 3 đầu, dòng tên mình highlight, ngoài top 10 hiện thêm dòng riêng "Bạn đứng thứ N (điểm/thời gian)"; tên render qua `escapeHtml`, không `innerHTML` thô

- [ ] **Step 3: Tab 🏆 riêng** — xem bảng mọi lúc (không cần vừa thi xong), pull lại mỗi lần mở tab; giữ nguyên hành vi xem lại đáp án + giải thích từng câu sau khi nộp (đã có ở mock hiện tại, không được mất khi nối luồng mới)

- [ ] **Step 4: Verify thủ công 3 máy** — 2 máy đăng ký tên khác nhau + 1 máy đăng ký trùng tên (phải 409); mỗi máy nộp 1 bài mock → cả 3 thấy cùng top 10 ở `http://<LAN-IP>:3000`; tắt mạng lúc nộp → nút "Nộp lại" hiện, có mạng bấm lại thành công

### Task 6: Docker + LAN chốt

**Files:**
- Modify: `docker-compose.yml` (environment SUPABASE_URL/KEY/PIN_SALT/ADMIN_CODE đọc từ `.env`), `.dockerignore` (đảm bảo ignore `.env`)

**Interfaces:**
- Consumes: toàn bộ Task 1–5.
- Produces: 1 lệnh build-chạy cho 3–4 máy LAN.

- [ ] **Step 1: Sửa compose + .dockerignore** — ENV có giá trị mặc định rỗng (thiếu thì app vẫn mở được, chỉ API điểm 503)

- [ ] **Step 2: Rebuild + verify**

Run: `docker compose up -d --build && sleep 3 && curl -s http://localhost:3000/health && curl -s http://localhost:3000/api/seed | head -c 60`
Expected: `{"ok":true}` + JSON seed; mở bằng LAN IP từ điện thoại cùng wifi vào được (sau khi user mở firewall 3000 theo hướng dẫn đã gửi)
