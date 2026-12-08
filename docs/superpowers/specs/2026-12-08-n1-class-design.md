# Thiết kế: Lớp học N1 — Cách A (trang buổi học + chat bên cạnh)

Ngày: 2026-12-08 · Trạng thái: **đã duyệt, triển khai**

## 1. Intent & vì sao

Bạn học N1 bằng ChatGPT nhưng nó không đúng ý: mỗi đoạn chat mới là quên sạch
bạn đã học gì, yếu gì; 3–4 người không học chung được. Tính năng này biến app
(từ chỗ chỉ luyện đề) thành **lớp học N1 cho nhóm 3–4 người, mỗi tài khoản một
lớp riêng**: đi theo lộ trình buổi cố định, AI nhớ năng lực từng người để điều
chỉnh độ sâu giải thích + độ khó bài tập, và người học chat hỏi đáp tự do ngay
trong buổi học.

## 2. Mục tiêu / ngoài phạm vi / chống chỉ định

- **Mục tiêu:**
  - Lộ trình N1 cố định theo buổi (mục tiêu ~30 buổi: từ vựng → ngữ pháp →
    đọc → nghe, bám cấu trúc đề N1 thật).
  - Mỗi buổi có trang bài học: lý thuyết + ví dụ + giải thích chi tiết
    (AI làm sâu thêm), bài tập về nhà, khung chat hỏi đáp trong phạm vi buổi.
  - Mỗi tài khoản có tiến độ + hồ sơ năng lực riêng (yếu phần nào, sai tag gì).
  - AI mất mạng/tắt vẫn học được (bài giảng + bài tập soạn sẵn luôn hiển thị;
    chỉ mất giải thích AI và chat, báo rõ cho người học).
- **Ngoài phạm vi (làm sau):** so sánh tiến độ giữa các thành viên trong nhóm,
  giáo viên giao bài thủ công, chấm điểm tự luận nghe/đọc bằng AI, app mobile.
- **Chống chỉ định:** tính năng đúng kỹ thuật nhưng vẫn thất bại nếu —
  AI bịa kiến thức ngữ pháp sai mà hiển thị như bài giảng chính thức;
  4 người học mà nội dung mỗi người một kiểu, không còn là "lớp chung".

## 3. Ràng buộc (từ code hiện tại — đã kiểm chứng)

- Backend `server.js` (~406 dòng): `node:http` thuần, route `if` nối tiếp,
  không framework. Route mới đi theo mẫu cũ (`tokenUser(pool, token)`).
- Auth: token trong bảng `sessions` (Postgres). Không có DATABASE_URL →
  mọi API cần DB trả 503 (mẫu `needDb`). Lớp học **yêu cầu DB**, không làm
  bản localStorage-only.
- Bảng đã có: `users`, `scores`, `progress(user_id, question_id, srs_level,
  wrong_count, xp_*)`. Thêm bảng mới, không sửa bảng cũ.
- AI: `lib/ai.ts` gọi Ollama local, **không bao giờ throw** (fallback về
  `explanation_vi` của seed). Chat buổi học bắt buộc qua lớp này.
- Frontend: `public/app.js` (~894 dòng) vanilla JS + bottomnav các tab.
  Thêm 1 tab "Lớp học", không đập lại kiến trúc.
- Ngân hàng câu hỏi N1 có sẵn (từ vựng/ngữ pháp/đọc/nghe/M3-M5) → bài tập
  về nhà lấy từ đây, không soạn câu hỏi mới thủ công ở bản đầu.
- Test: vitest, 30+ file trong `tests/`. Tính năng mới phải có test.

## 4. Các cách đã cân nhắc (chọn A ngày 2026-12-08)

- **A — Trang buổi học + khung chat bên cạnh (ĐÃ CHỌN).** Ổn định, hợp kiến
  trúc hiện tại, AI tắt vẫn học được, cả nhóm đi chung lộ trình.
- **B — Chat là lớp học** (AI dạy hoàn toàn trong chat). Loại: chất lượng
  phụ thuộc hoàn toàn vào Ollama local (yếu hơn ChatGPT nhiều), khó làm bài
  nghe/đọc dài trong chat.
- **C — Lộ trình cứng + AI chỉ là gia sư phụ.** Loại: cá nhân hóa quá nông,
  không chữa được điểm đau với ChatGPT.

## 5. Thiết kế cách A

### 5.1. Lộ trình (curriculum) — file dữ liệu, không cứng trong code

- File `data/curriculum-n1.json`: mảng các buổi, mỗi buổi gồm
  `id, index, title, section (vocab|grammar|reading|listening), goals_vi,
  lesson_vi (bài giảng soạn sẵn, markdown nhẹ), example_ids (câu ví dụ),
  homework_rule (lấy bao nhiêu câu, section nào, độ khó khởi điểm)`.
- Bản đầu ~30 buổi bao phủ cấu trúc đề N1; nội dung bài giảng soạn sẵn bằng
  tay (chất lượng do người quyết, AI không được bịa bài giảng).
- Mở khóa buổi tiếp theo khi nộp bài tập về nhà buổi trước (không yêu cầu
  điểm tối thiểu ở bản đầu — quyết định của người yêu cầu, xem mục 7).

### 5.2. Hồ sơ năng lực + thích ứng (phần "dẫn dắt theo năng lực")

- Bảng mới `class_progress(user_id, lesson_id, status, hw_score, hw_total,
  weak_tags[], updated_at)` — trạng thái từng buổi của từng người.
- Bảng mới `class_chat(user_id, lesson_id, role, content, created_at)` —
  lịch sử hỏi đáp, vừa để AI nhớ ngữ cảnh vừa để người học xem lại.
- Sau mỗi bài tập về nhà: rút `weak_tags` từ câu sai (dùng `tags` sẵn có
  của seed, vd `grammar:tsutsuaru`) → gộp vào hồ sơ năng lực của tài khoản.
- Thích ứng ở 2 chỗ, không phá lộ trình chung:
  1. **Độ sâu giải thích:** prompt gửi Ollama kèm weak_tags của người học
     ("học viên này hay sai X, giải thích kỹ chỗ X") → cùng một buổi, người
     yếu nhận giải thích chi tiết hơn.
  2. **Độ khó bài tập:** `homework_rule` + tỉ lệ câu khó tăng/giảm theo điểm
     bài trước (dùng thang hard 0.15/0.3/0.5 đã có ở quiz/mock).
- Bài kiểm tra đầu vào: **không làm ở bản đầu** (builder tự ghi nhận là
  bước mở rộng; lộ trình bắt đầu từ buổi 1 cho mọi người).

### 5.3. Chat hỏi đáp trong buổi

- API mới `POST /api/lesson/chat` (theo mẫu route cũ + `tokenUser`):
  nhận `{ token, lesson_id, message }`, nạp ngữ cảnh = bài giảng buổi đó +
  weak_tags của người học + ~10 tin nhắn gần nhất, gọi `lib/ai.ts`,
  lưu cả hỏi lẫn đáp vào `class_chat`, timeout + fallback như hiện tại.
- Chắn ảo giác: system prompt bắt AI chỉ trả lời trong phạm vi buổi học +
  tiếng Việt; câu trả lời hiển thị nhãn "AI giải thích (có thể sai, đối
  chiếu bài giảng)" — không bao giờ trình bày như đáp án chính thức.
- Rate-limit thô theo tài khoản (vd 30 tin/buổi/ngày) để tránh spam Ollama.

### 5.4. API + UI mới (tóm tắt cho builder)

- API: `GET /api/curriculum` (danh sách buổi + trạng thái của tôi),
  `GET /api/lesson?id=` (bài giảng + bài tập về nhà đã cá nhân hóa),
  `POST /api/lesson/homework` (nộp bài → chấm, lưu `class_progress`),
  `POST /api/lesson/chat` (mục 5.3). Tất cả cần token, cần DB.
- UI: tab bottomnav "Lớp học" → danh sách buổi (khóa/mở/điểm) → trang buổi
  (bài giảng, ví dụ, giải thích AI, bài tập, khung chat). Mobile-first như
  các tab cũ.
- Test mới: curriculum load + mở khóa, homework submit + weak_tags,
  chat fallback khi Ollama tắt, per-user isolation (2 user khác tiến độ).

## 6. Thứ tự làm (đề xuất)

1. Curriculum JSON + `GET` API + tab danh sách buổi (học được ngay, chưa AI).
2. Trang buổi + bài tập về nhà + chấm + `class_progress`.
3. Chat trong buổi + weak_tags + giải thích thích ứng.

## 7. Các quyết định đã chốt với người yêu cầu

- Mỗi tài khoản một lớp riêng; vừa lộ trình cố định vừa thích ứng năng lực.
- Cách A; mở khóa buổi sau khi nộp bài (không yêu cầu điểm tối thiểu);
  nhãn cảnh báo AI có thể sai; chưa làm kiểm tra đầu vào ở bản đầu.

## 8. Để lại cho builder

- Số buổi chính xác + dàn nội dung từng buổi (đề xuất 30, chốt khi soạn).
- Schema SQL chi tiết, giới hạn rate-limit cụ thể, số tin nhắn ngữ cảnh.
- Có dùng `progress` cũ song song hay chỉ `class_progress` mới.
