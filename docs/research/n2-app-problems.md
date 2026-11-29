# Nghiên cứu: Dựng app học N2 giải trí cho nhóm nhỏ — cần giải quyết vấn đề gì?

> Bối cảnh: app cho vài người học với nhau, nhưng yêu cầu lượng kiến thức lớn + đầy đủ như đề thi thật.
> Nguồn chuẩn cần đối chiếu: https://www.jlpt.jp/e/ , https://www.jlpt.jp/e/about/levelsummary.html , JEES. Số liệu dưới đây tổng hợp từ kiến thức phổ biến — cần verify lại với đề thi thật các năm trước khi chốt content.

## 1. Tóm tắt nhanh

Với app ít user, bài toán **không phải scale**, mà là 3 cục chính:

1. **Content N2 rất to** — hàng nghìn từ vựng/kanji/mẫu ngữ pháp + audio nghe. Làm không đủ thì "vui nhưng không đỗ".
2. **Giải trí ≠ dễ dãi** — game hóa phải gắn với format đề thật, nếu không sẽ lệch thi.
3. **Đo được chất lượng** — phải có mock test + scoring + phân tích điểm yếu như đề thật.

## 2. Cấu trúc đề N2 chuẩn (để bám cho đủ)

N2 có 2 section thi (thi liền, giải lao giữa giờ):

| Section | Nội dung | Thời gian | Điểm |
|---|---|---|---|
| 言語知識（文字・語彙・文法）・読解 | Từ vựng, Kanji, Ngữ pháp, Đọc hiểu | ~105 phút | 120 điểm (60 từ vựng/ngữ pháp + 60 đọc) |
| 聴解 (Nghe hiểu) | Nghe: đối thoại, phản hồi nhanh, tóm ý | ~50 phút | 60 điểm |
| **Tổng** | | ~155 phút | **180 điểm** |

Điểm đỗ: **≥90/180 tổng + mỗi section ≥19/60** (điểm liệt). Nghĩa là không được bỏ hẳn nghe hay đọc.

Các dạng câu hỏi cần cover đủ:
- **文字・語彙:** đọc kanji, chọn từ đúng ngữ cảnh, từ đồng nghĩa, cách dùng từ (用法).
- **文法:** điền ngữ pháp vào câu, sắp xếp câu (並べ替え), điền vào đoạn văn.
- **読解:** đọc ngắn, đọc trung, đọc dài, tìm thông tin (情報検索).
- **聴解:** 課題理解 (hiểu đề), ポイント理解, 概要理解, 即時応答 (phản xạ nhanh), 統合理解 (tổng hợp).

=> App "đầy đủ như đề thi" = phải có đủ 5 nhóm dạng này + audio + bấm giờ.

## 3. Các nhóm vấn đề cần giải quyết

### Vấn đề 1: Ngân hàng kiến thức N2 — to, nặng, dễ thiếu
- **Khối lượng ước tính:** Từ vựng ~6.000 (trong đó N2 chuyên ~1.500-2.000 từ mới sau N3), Kanji ~1.000 (đọc ~300-400 kanji mới), Ngữ pháp ~180-250 mẫu (〜わけではない, 〜ざるを得ない, 〜に越したことはない...), Đọc ~hàng trăm bài, Nghe ~hàng trăm file audio.
- **Khó với nhóm nhỏ:** không ai ngồi nhập tay hết được; lấy đề thật các năm về nhập thì dính **bản quyền** (đề JLPT không public chính thức, các sách Soumatome/Shinkanzen đều có copyright).
- **Hướng giải:**
  - Không ôm hết ngày 1. Làm theo phase: Phase 1 = Ngữ pháp + Từ vựng core (dễ số hóa nhất), Phase 2 = Đọc, Phase 3 = Nghe (tốn nhất vì cần audio + script).
  - Mỗi câu hỏi lưu theo schema chuẩn: `{ level, section, dạng_câu, stem, choices[4], answer, giải_thích, audio_url?, tags }`. Có tags mới lọc được "điểm yếu nghe phản xạ".
  - Nguồn content hợp pháp: tự biên theo format đề (paraphrase), dùng sách đã mua để tham khảo (không scan nguyên), hoặc dùng dataset mở (ví dụ Tatoeba cho câu ví dụ — kiểm tra license), thuê/ghi audio riêng hoặc dùng TTS (ghi rõ là TTS luyện phản xạ, không thay đề thật).
  - Seed tối thiểu để app có giá trị: ~500 từ core + 100 mẫu ngữ pháp + 200 câu trắc nghiệm + 20 bài đọc + 20 bài nghe. Dưới ngưỡng này app sẽ "vui 3 ngày rồi chán".

### Vấn đề 2: Giải trí nhưng vẫn đỗ — dễ bị lệch
- **Nguy cơ:** game vui (rắn săn mồi, gacha, streak) khiến user cày điểm XP nhưng né phần khó (đọc dài, nghe dài) — đúng phần quyết định đỗ.
- **Hướng giải:**
  - Mọi game phải map về kỹ năng thi: ví dụ quiz 4 đáp án bấm giờ 30s = luyện tốc độ 文字・語彙; sắp xếp câu tính điểm combo = 文法並べ替え; đấu 1v1 bạn bè = 2 người cùng làm 1 đề mini 10 câu.
  - Cơ chế đã chứng minh nên dùng: **SRS (lặp lại ngắt quãng)** cho từ/kanji, **streak + XP theo kỹ năng** (tách XP Nghe/Đọc/Từ vựng riêng, không gộp chung), **boss/mock test** mở khóa theo tuần.
  - Chốt nguyên tắc: "vui ở vòng luyện, nghiêm ở vòng thi thử" — mock test phải y hệt đề thật (giao diện, bấm giờ, không pause, chấm điểm liệt).

### Vấn đề 3: Kỹ thuật cho vài user — giữ đơn giản, rẻ, vẫn đủ nghe/audio
- **Không cần:** microservices, K8s, recommender ML phức tạp.
- **Cần:**
  - 1 web app là đủ (mobile-responsive), PWA để mở trên điện thoại lúc rảnh. Nếu muốn native sau thì tính.
  - Auth đơn giản (1 nhóm, invite code là đủ, không cần OAuth phức tạp).
  - Lưu tiến độ học từng người: đã học từ nào, SRS level, lịch sử mock test.
  - Audio nghe: file mp3 + script + transcript; cho phép nghe 1 lần / 2 lần giống thi thật; hỗ trợ offline hoặc preload vì mạng yếu là toang phần nghe.
  - Stack gợi ý rẻ-nhanh: Next.js hoặc Vite + Supabase/Firebase (auth + Postgres + storage audio miễn phí tier nhỏ). Không tự dựng server nếu không cần.
- **Vấn đề ít user nhưng chí mạng:** ít dữ liệu => không có "big data" để adaptive learning xịn. Thay bằng rule đơn giản: ưu tiên ôn câu sai nhiều + sắp tới hạn SRS.

### Vấn đề 4: Đo chất lượng "đầy đủ như đề thi"
- **Cần có:**
  - Mock test full 2 section + chấm theo thang 180 + điểm liệt 19/60.
  - Dashboard điểm yếu: sai nhiều ở dạng nào (用法? 並べ替え? 即時応答?), tốc độ làm bài (giây/câu).
  - Lịch sử tiến bộ theo tuần để nhóm nhỏ nhìn thấy nhau (leaderboard theo section, không chỉ tổng điểm — tránh đứa cày từ vựng gánh team).
- **Nếu không có phần này:** không ai biết app đã "đủ" chưa, học mãi vẫn lo.

### Vấn đề 5: Quy trình nạp content lâu dài
- Nhóm nhỏ không thể 1 lần là xong. Cần công cụ nhập liệu nhanh: form thêm câu hỏi, import CSV/JSON, preview như khi thi, gắn tag.
- Cần 1 người "ra đề" duyệt lại giải thích tiếng Việt (vì giải thích sai còn tệ hơn không có).
- Version content: gắn `source` cho mỗi câu (tự biên / tham khảo sách nào trang mấy) để sau này sửa.

### Vấn đề 6: Pháp lý + kỳ vọng
- Không scan/upload nguyên sách Soumatome/Shinkanzen hay đề lậu vào app public. Nhóm kín vài người tự học thì rủi ro thấp hơn, nhưng nếu sau này public thì phải thay bằng content tự biên.
- Nói rõ với nhóm: app là **bổ trợ + luyện đề**, không thay giáo trình gốc.

## 4. Thứ tự ưu tiên gợi ý

1. Chốt schema câu hỏi + seed 200 câu Ngữ pháp/Từ vựng (nhanh nhất, có game ngay).
2. Thêm SRS + XP tách theo kỹ năng + đấu bạn bè.
3. Thêm Đọc (20 bài) + mock mini.
4. Thêm Nghe (tốn nhất — làm cuối).
5. Thêm mock full + dashboard điểm liệt.

## 5. Việc cần verify tiếp (primary source)
- [ ] Đối chiếu số câu/thời gian N2 mới nhất tại https://www.jlpt.jp/e/about/format.html
- [ ] Chốt list ~200 mẫu ngữ pháp N2 từ 1 giáo trình gốc (chọn 1: Shinkanzen hay Soumatome để bám)
- [ ] Quyết định nguồn audio: tự ghi / TTS / mua
