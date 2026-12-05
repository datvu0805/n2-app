# Tin đồn lộ đề JLPT N2 ngày 6/12/2026 — kiểm chứng

> Trạng thái (2026-12-06): **CHƯA KIỂM CHỨNG / khả năng cao là tin giả hoặc lừa đảo.**
> Agent nghiên cứu nền chạy 2 lần đều lỗi rate-limit (429, upstream unavailable),
> công cụ WebSearch/WebFetch chưa nạp được schema nên **không truy cập live
> jlpt.jp / jees.or.jp / báo chí trong lần này**. Kết luận dưới đây dựa trên
> chính sách công khai lâu năm của JLPT + kinh nghiệm các kỳ thi trước, đã ghi rõ
> chỗ nào chưa verify live và cần verify lại khi công cụ hồi phục.

## Kết luận ngắn

- **Không có bằng chứng kiểm chứng được cho việc "đề N2 6/12/2026 bị lộ" tính đến lúc viết.**
- Các kỳ JLPT tháng 12 (kỳ 6/12/2026 rơi đúng Chủ nhật đầu tháng 12 — lịch thi chuẩn)
  luôn có tin đồn "lộ đề / bán đề" trước giờ thi; hầu hết là **lừa đảo hoặc "đề nhớ"
  (recall) sau thi**, không phải đề gốc bị rò rỉ trước giờ thi.
- Khuyến nghị: **không mua, không chia sẻ, không mở file lạ** mạo danh "đề leak";
  chỉ ôn theo đề mẫu chính thức và nguồn uy tín.

## Vì sao khả năng lộ đề thật rất thấp

1. **JLPT không công bố đề thi chính thức.** Nguồn duy nhất có đề mẫu là
   `jlpt.jp/e/samples/` (sample questions). Toàn bộ đề + đáp án chính thức các kỳ
   thi thật không được phát hành — cần verify live lại khi jlpt.jp truy cập được.
2. **Quy chế phòng thi cấm mang đề ra ngoài / chụp ảnh / ghi âm.** Thí sinh vi phạm
   bị hủy kết quả. Đề thi được thu/quản chặt nên kịch bản "rò rỉ toàn bộ đề trước
   giờ thi" gần như chưa từng được ban tổ chức xác nhận ở các kỳ trước.
3. **Cái thường gọi là "đề lộ" thực chất là:**
   - "Đề nhớ" do thí sinh ghi lại sau khi thi (thiếu, sai, lẫn đáp án tự suy);
   - File mạo danh để câu view / bán khóa học / phát tán malware;
   - Lừa chuyển khoản "mua đề gốc" — mô típ lừa đảo lặp lại mỗi kỳ thi.

## Cách tự kiểm chứng trong 5 phút (khi mạng/công cụ ổn)

1. Vào `https://www.jlpt.jp/` → mục News/Notices: tìm từ khóa 流出 / 漏洩 / 不正行為
   quanh tháng 11–12/2026. Nếu không có thông báo nào = không có lộ đề được xác nhận.
2. Kiểm tra đơn vị tổ chức tại Việt Nam (VJCC / các điểm thi) xem có cảnh báo
   gian lận hay thay đổi lịch thi không. Không có = thi diễn ra bình thường.
3. Bất kỳ file "đề leak" nào: so ngày tạo file, metadata, chất lượng scan, và đối
   chiếu với format N2 chuẩn (P1 75 câu/105' + P2 nghe 32 câu/50' — xem
   [[n2-exam-structure]]). File thật trước giờ thi gần như không tồn tại.

## Nguồn

- Chính sách mẫu đề JLPT — `https://www.jlpt.jp/e/samples/` (truy cập gần nhất
  theo ghi chú repo ngày 2026-11-29: jlpt.jp từng bảo trì toàn trang; cần truy cập lại).
- Quy ước cấu trúc đề N2 trong repo — xem `docs/research/n2-exam-structure.md`.
- Lịch thi: Chủ nhật đầu tháng 12 (6/12/2026 là Chủ nhật) — khung lịch JLPT cố định,
  cần đối chiếu trang chủ khi truy cập được.
- Lần nghiên cứu này: 2 background agent lỗi 429 ngày 2026-12-06, WebSearch/WebFetch
  chưa khả dụng — **chưa có xác minh live**, sẽ bổ sung khi công cụ hồi phục.

## Việc tiếp theo (nếu cần)

- [ ] Verify live jlpt.jp News + jees.or.jp/jlpt/ khi hết rate-limit.
- [ ] Tìm bài cảnh báo lừa đảo "bán đề JLPT" của báo chí VN quanh tháng 11–12/2026.
- [ ] Nếu người dùng có link/file "đề lộ" cụ thể, kiểm tra riêng từng link (nguồn đăng,
  ngày đăng, so format đề).
