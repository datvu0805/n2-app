# Cấu trúc đề thi JLPT N2 + Kế hoạch cho app

> Ghi chú nguồn: số liệu dưới đây tổng hợp từ hiểu biết về đề N2 các năm + đối chiếu tài liệu nhóm đã có
> (`docs/research/n2-app-problems.md`, plan Phase 1). Agent tra cứu nguồn chính thống (jlpt.jp) bị lỗi mạng
> nên **các con số cần verify lại với đề mẫu chính thức** trước khi chốt seed: https://www.jlpt.jp/e/samples/sample09.html
> và https://www.jlpt.jp/e/about/composition.html. Khung cấu trúc (tên phần, dạng bài, luật tính giờ) ổn định nhiều năm.

## 1. Tổng quan (khung bất biến)

- Thi trong **1 buổi, 2 section liên tiếp**, không nghỉ dài giữa chừng:
  - **Section 1: Ngôn ngữ + Đọc — 105 phút**: 文字・語彙・文法 (kiến thức ngôn ngữ) + 読解 (đọc hiểu).
  - **Section 2: Nghe — 50 phút**: 聴解, phát audio chung cả phòng, **mỗi câu chỉ phát 1 lần**, hết băng là hết giờ.
- **Thang điểm**: 3 điểm thành phần × 60 = **tổng 180**: 言語知識 (từ vựng + ngữ pháp) / 読解 / 聴解.
- **Đỗ**: tổng **≥ 90/180** VÀ mỗi phần **≥ 19/60** (điểm liệt). Giỏi 1 phần không gánh được phần liệt — app hiện tại tách XP vocab/grammar là đúng hướng, cần tách tiếp điểm Đọc và Nghe riêng.

## 2. Section 1 — Chữ, Từ vựng, Ngữ pháp (~35–40 câu, ước lượng)

| Mondai | Dạng | Ước lượng |
|---|---|---|
| 1 | 漢字読み — chọn cách đọc kanji trong câu | ~5 |
| 2 | 表記 — chọn cách viết kanji của từ hiragana | ~5 |
| 3 | 文脈規定 — điền từ hợp ngữ cảnh | ~7 |
| 4 | 言い換え類義 — chọn từ đồng nghĩa thay thế phần gạch chân | ~5 |
| 5 | 用法 — chọn câu dùng đúng từ đã cho | ~5 |
| 6 | 文法形式判断 — điền trợ từ/dạng ngữ pháp vào __( )__ | ~12 |
| 7 | 文の組み立て — sắp xếp ★ vào vị trí đúng | ~5 |
| 8 | 文章の文法 — điền vào đoạn văn ngắn | ~5 |

App hiện tại phủ được mondai 1–6 (dạng choice 4 đáp án). **Thiếu**: mondai 7 (xếp sao ★), mondai 8 (đục lỗ đoạn văn — cần thêm field `passage`).

## 3. Section 1 — Đọc hiểu (~20 câu, ước lượng)

| Dạng | Mô tả | Ước lượng |
|---|---|---|
| 短文 | Đoạn ngắn ~200 chữ, 1 câu hỏi | ~5 |
| 中文 | Đoạn vừa ~500 chữ, 3 câu hỏi/đoạn | ~9 (3 đoạn) |
| 統合理解 | 2 văn bản đối chiếu (vd: thư + tờ rơi) | ~2 |
| 主張理解 | Đoạn dài ~900 chữ (essay/bình luận), hỏi ý chính | ~3 |
| 情報検索 | Tra cứu thông tin (quảng cáo, hướng dẫn) | ~2 |

App hiện tại **chưa có gì** cho đọc hiểu. Schema cần thêm: `passage` (đoạn văn), `qtype: order` đã có trong plan nhưng chưa dùng cho mondai 7.

## 4. Section 2 — Nghe hiểu (~28–32 câu, 50 phút, ước lượng)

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
