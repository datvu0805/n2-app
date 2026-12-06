# N1 Listening Rebuild — Design (2026-12-06)

## Intent & why
Phần nghe N1 hiện tại quá dễ: 20 câu 聞き取り chỉ 45–110 ký tự (1–2 câu),
60 câu 即時応答 1 đổi 1. Người học nghe được 1 câu là khoanh được,
không ép hiểu đoạn văn + bẫy như đề thật. Mục tiêu: mọi câu nghe N1
đều là đoạn văn/hội thoại dài, đáp án nhử kiểu N1 (trích nguyên văn
nhưng sai kết luận, đổi ý phút cuối, số liệu na ná nhau).

## Goals
- Xóa sạch câu ngắn: toàn bộ `li-k` (20 câu ghép Tanaka) + `li-s`
  thường (60 câu chào hỏi sơ cấp) khỏi bank sát đề.
- Giữ lõi khó hiện có: `li-t` (24 即時応答 khó) + `li-e/li-g/li-h`
  (~28 hội thoại trung–dài) sau khi rà lại chất lượng bẫy.
- Viết tay thêm ~60–80 đoạn dài mới (8–12 lượt, 300–500 chữ) phủ đủ
  5 mondai N1 thật: 課題理解・ポイント理解・概要理解・統合理解,
  + giữ ~20 即時応答 khó (kính ngữ, từ chối khéo).
- Mỗi câu có transcript đầy đủ, 4 lựa chọn, giải thích tiếng Việt
  chỉ rõ bẫy (trích nguyên văn sai / đổi ý / số liệu nhiễu).
- Đề thi (`lib/exam.ts` N1_LISTENING) ráp đủ quota mà không bao giờ
  rơi vào câu ngắn nữa.

## Non-goals / anti-goals
- Phần đọc: GIỮ NGUYÊN 2000 câu, không viết lại độ dài (đã chuẩn N1,
  đủ ~42 đề). Chỉ nâng bẫy sau, ngoài phạm vi đợt này.
- Không thu âm audio trong đợt này (`audio_url` vẫn null).
- Không dùng generator ghép câu Tanaka cho đoạn dài (văn giả, bẫy máy)
  — generator cũ ngừng dùng cho listening.
- Thất bại nếu: vẫn còn câu transcript <200 chữ lọt vào đề sát đề,
  hoặc bẫy đọc 1 câu đã khoanh được.

## Constraints
- Schema giữ nguyên: `id/level/section/qtype/mondai/stem/choices/answer/
  transcript/audio_url/explanation_vi/tags` (`scripts/gen-n1-listening.mjs`).
- Id mới dùng prefix tiếp nối, không trùng `li-*` cũ; xóa câu cũ bằng
  script lọc thay vì sửa tay từng câu.
- Test hiện có (`tests/n1-listening.test.ts`, `listening.test.ts`,
  quota trong `lib/exam.ts`) phải xanh sau rebuild.

## Approaches (đã chọn C)
- A — Viết tay toàn bộ ~120 đoạn: chuẩn nhất nhưng lâu (2–3 đợt).
- B — Nâng generator tự sinh đoạn dài: nhanh nhưng văn gượng, bẫy máy.
- **C — Lai (đã chọn): xóa câu ngắn, giữ ~50 câu khó hiện có, viết tay
  thêm ~60–80 đoạn dài theo đúng 5 mondai N1. Lý do: có đề khó ngay
  trong 1 đợt, chỗ thiếu bù generator sau.**

## Quyết định đã chốt với user
- Nghe: đập đi xây lại theo C.
- Đọc: giữ nguyên 2000 câu.
- 即時応答 dễ bỏ hết, chỉ giữ ~20 câu khó.

## Việc còn lại cho builder (plan tiếp theo)
- Script lọc/xóa `li-k` + `li-s` thường khỏi seed + bank chính.
- Rà soát `li-t/li-e/li-g/li-h`, loại/gắn cờ câu bẫy non.
- Viết ~60–80 đoạn mới theo quota 5 mondai, mỗi mondai có mẫu bẫy riêng.
- Cập nhật seed, chạy test + kiểm tra ráp đề đủ quota.
