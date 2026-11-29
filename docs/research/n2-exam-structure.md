# Cấu trúc đề thi JLPT N2 + Kế hoạch cho app

> Trạng thái verify (2026-11-29): nguồn chính thống `jlpt.jp` đang **bảo trì toàn trang**,
> `jees.or.jp/jlpt/` 404, `jpf.go.jp` chặn 403; agent verify lỗi rate-limit (429).
> Số câu chuẩn dưới đây do **chính chủ dự án chốt** (đối chiếu đề mẫu các năm — JLPT không
> công bố số câu cố định từng mondai nhỏ): **P1 = 75 câu/105' (từ vựng 30 + ngữ pháp 21 + đọc 24),
> P2 = 32 câu nghe/50'**. Khi `jlpt.jp` hết bảo trì, verify lại:
> /e/about/composition.html, /e/samples/sample09.html, /e/about/levelsummary.html.

## 1. Tổng quan (khung bất biến)

- Thi trong **1 buổi, 2 section liên tiếp**, không nghỉ dài giữa chừng:
  - **Phần 1: Kiến thức ngôn ngữ + Đọc — 105 phút, 75 câu**: 文字・語彙・文法 + 読解.
  - **Phần 2: Nghe — 50 phút, 32 câu**: 聴解, phát audio chung cả phòng, **mỗi câu chỉ phát 1 lần**, hết băng là hết giờ.
- **Thang điểm**: 3 điểm thành phần × 60 = **tổng 180**: 言語知識 (từ vựng + ngữ pháp) / 読解 / 聴解.
- **Đỗ**: tổng **≥ 90/180** VÀ mỗi phần **≥ 19/60** (điểm liệt).

## 2. Phần 1 — Kiến thức ngôn ngữ: 51 câu (105 phút, chung với đọc hiểu)

| Khối | Mondai | Dạng | Số câu |
|---|---|---|---|
| Từ vựng & chữ Hán (30) | 1 | 漢字読み — chọn cách đọc kanji trong câu | ↓ |
| | 2 | 表記 — chọn cách viết kanji của từ hiragana/kana | 30 |
| | 3 | 語形成 — cấu tạo từ | ↓ |
| | 4 | 文脈規定 — điền từ hợp ngữ cảnh | ↓ |
| | 5 | 言い換え類義 — chọn từ đồng nghĩa phần gạch chân | ↓ |
| | 6 | 用法 — chọn câu dùng đúng từ đã cho | ↓ |
| Ngữ pháp (21) | 7 | 文法形式判断 — điền trợ từ/dạng ngữ pháp vào __( )__ | 21 |
| | 8 | 文の組み立て — sắp xếp ★ vào vị trí đúng | ↓ |
| | 9 | 文章の文法 — điền vào đoạn văn ngắn (đục lỗ) | ↓ |

> App: choice 4 đáp án phủ được Mondai 1–6 + 7; **Mondai 8 (xếp sao ★) cần `qtype: order` UI riêng; Mondai 9 cần field `passage`.**

## 3. Phần 1 — Đọc hiểu: 24 câu (Mondai 10–14, chung 105 phút)

| Mondai | Dạng | Mô tả |
|---|---|---|
| 10 | 短文 | Đoạn ngắn, 1 câu hỏi |
| 11 | 中文 | Đoạn vừa ~500 chữ, 3 câu hỏi/đoạn |
| 12 | 統合理解 | 2 văn bản đối chiếu (vd: thư + tờ rơi) |
| 13 | 長文 (trường văn) | Đoạn dài (essay/bình luận), hỏi ý chính |
| 14 | 情報検索 | Tra cứu thông tin (quảng cáo, hướng dẫn, bảng biểu) |

Tổng 24 câu. Schema đã có: `passage` + `mondai` (短文/中文/統合理解/主張理解/情報検索).

## 4. Phần 2 — Nghe hiểu: 32 câu, 50 phút

| Mondai | Dạng | Nghe | Đáp án in sẵn? |
|---|---|---|---|
| 1 課題理解 | Nghe đoạn hội thoại + nhìn tranh/tình huống, hỏi phải làm gì | 1 lần | Có (4 lựa chọn) |
| 2 ポイント理解 | Nghe hội thoại/thông báo, hỏi điểm chính | 1 lần | Có |
| 3 概要理解 | Nghe độc thoại dài, hỏi ý chính | 1 lần | Có |
| 4 即時応答 | Nghe 1 câu ngắn → chọn câu đáp lại đúng nhất | 1 lần | **Không** — chỉ nghe |
| 5 統合理解 | Nghe 2 đoạn dài liên quan, so sánh/tổng hợp | 1 lần | Có |

Luật làm app luyện nghe phải mô phỏng: **phát đúng 1 lần, không pause, không tua**, mondai 4 hiện câu hỏi dạng audio-only (không hiện chữ câu hỏi trước khi phát). Preload audio trước giờ thi, mất mạng giữa chừng → bài làm dở phải giữ lại.

## 5. Đối chiếu với app hiện tại

| Có rồi | Thiếu |
|---|---|
| Schema `Question` choice 4 đáp án + `validateQuestion` | Field `passage` (đọc hiểu, mondai 8), `audio_url` + `transcript` (nghe), `mondai` (mã dạng bài), `qtype: order` cho sắp xếp sao |
| Quiz luyện 10 câu/30s, mock 20 câu/10 phút | Mock full-format (105' + 50'), timer theo section, nghe phát 1 lần |
| XP tách vocab/grammar, SRS, leaderboard đang thiết kế | XP/điểm tách **Đọc** và **Nghe** riêng (bắt buộc vì điểm liệt tính riêng) |
| Quy định "không nút chết" (ẩn audio) | Bỏ quy định này khi sang phase nghe — hiện nút phát đúng luật 1 lần |

## 6. Kế hoạch đề xuất (sau khi xong leaderboard)

- **Phase Nghe-A (schema + seed chữ):** thêm `passage/audio_url/transcript/mondai` vào schema (tương thích ngược), seed đọc hiểu trước vì không cần audio (~20 đoạn).
- **Phase Nghe-B (audio):** audio **tự sản xuất** (thuê đọc/TTS giọng chuẩn, không dùng audio sách lậu) → lưu Supabase Storage, repo chỉ giữ URL (đúng constraint plan). Seed ~30 câu nghe mẫu.
- **Phase Nghe-C (UI nghe):** màn nghe riêng — preload, phát 1 lần, khóa tua, mondai 4 ẩn chữ; sai vẫn hiện transcript + giải thích sau khi nộp.
- **Phase Mock-Full:** mock đúng format thi thật (section 1: 105' + section 2: 50'), điểm 3 đầu riêng + cảnh báo điểm liệt, bài này mới lên bảng xếp hạng.

Thứ tự làm: leaderboard trước (đang thiết kế) → đọc hiểu → nghe → mock full. Mỗi phase có test vitest riêng như plan cũ.
