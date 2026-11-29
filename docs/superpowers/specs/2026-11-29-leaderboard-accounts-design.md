# Design: Tài khoản đơn giản + Bảng xếp hạng Top 10 (Supabase)

Ngày: 2026-11-29. Cách đã chọn: **C — bảng chung qua Supabase** (bỏ A local-only, B file JSON vì không chống trùng nickname và khó chia sẻ).

## Intent & why

Nhóm vài người cùng ôn N2 muốn đua nhau cho vui: mỗi người có nickname riêng không trùng, làm bài thi thử xong thấy ngay mình đứng thứ mấy trong top 10. Vui là chính, không phải thi cử nghiêm túc.

## Goals

- Đăng ký siêu đơn giản trên điện thoại: mở app → nhập nickname + PIN 4–6 số → chơi ngay. Không email, không OAuth, không mật khẩu phức tạp.
- Nickname là duy nhất (không phân biệt hoa/thường, trim khoảng trắng). Đăng ký trùng → báo ngay "tên này có người dùng rồi, chọn tên khác".
- PIN để giữ chỗ: ai quên PIN thì coi như mất tên đó (không làm "quên PIN" ở bản này).
- Nộp bài mock xong: điểm tự lên bảng, hiện top 10 + vị trí của mình (kể cả ngoài top 10 thì vẫn hiện dòng "bạn đứng thứ N").
- Xếp hạng: điểm cao trước; bằng điểm thì thời gian làm bài ít hơn thắng; vẫn bằng thì ai nộp trước thắng.
- Bảng "bên cạnh": màn hình rộng thì panel cạnh kết quả; điện thoại thì bảng nằm ngay dưới kết quả + thêm tab 🏆 riêng, lúc nào cũng xem được.
- Mỗi người chỉ chiếm 1 dòng trên bảng (lấy bài tốt nhất), tránh 1 người cày chiếm cả top 10.

## Non-goals / anti-goals

- Không OAuth/social, không email, không "quên PIN", không đổi tên/PIN sau đăng ký (bản sau).
- Không kiểm duyệt tên xấu bằng AI — chỉ chặn tên trống/quá dài (>20 ký tự).
- Thất bại vẫn là thất bại nếu: hiện nút mà bấm không được; bảng xếp hạng chậm hơn 3 giây mới hiện; mất mạng giữa bài thi thì mất bài (phải giữ được bài như plan cũ).

## Constraints

- Phone-first theo skill ui-ux-pro-max: 1 cột 360px, nút ≥44px, tiếng Việt 1 động từ, đúng/sai kèm icon + chữ.
- Server hiện tại là `node:http` thuần + Docker; thêm `@supabase/supabase-js` vào dependencies, key đọc từ ENV (`SUPABASE_URL`, `SUPABASE_KEY`), không hardcode.
- Game rule (chấm điểm, xếp hạng) viết dạng pure function trong `lib/` để test bằng vitest không cần mạng.
- Chỉ bài **mock mini (20 câu / 10 phút)** được lên bảng — bài luyện không tính, vì đề luyện ngắn/dài khác nhau sẽ không công bằng. (Điểm này chờ chủ chốt xác nhận.)
- Tên + PIN truyền qua HTTPS khi deploy thật; bản chạy local/Docker nội bộ chấp nhận HTTP.

## Approaches đã cân nhắc

- **A. Mỗi máy tự chơi (localStorage):** nhanh nhất nhưng mỗi máy chỉ thấy mình → chết cái "vui đua nhau". Bỏ.
- **B. Bảng chung lưu file JSON trên server:** thấy chung được nhưng ai cũng ghi tên bừa, không chặn trùng thật, đổi máy chủ dễ mất. Bỏ.
- **C. Supabase (chọn):** bảng `users` + `scores`, unique constraint chặn trùng ở DB, xem mọi nơi, đúng hướng plan Phase 1 Task 5. Giá phải trả: cần 1 project Supabase + gắn key vào ENV/Docker.

## Thiết kế đã chốt với chủ (phần how)

1. **Đăng ký:** màn hình đầu app nếu chưa có tài khoản trên máy: ô "Tên của bạn" + ô "PIN 4–6 số" + nút "Chơi". Server chuẩn hóa nickname (trim + lowercase để check trùng), PIN chỉ lưu dạng hash SHA-256 + salt (salt trong ENV). Trả về token (uuid) lưu localStorage; các lần sau tự nhớ.
2. **Bảng `users`:** `id uuid pk, nickname text unique, nickname_norm text unique, pin_hash text, created_at`. **Bảng `scores`:** `id uuid pk, user_id fk, mode='mock', score int, total int, duration_sec int, created_at`. Xem `supabase/schema.sql` mở rộng.
3. **API thêm vào `server.js`:** `POST /api/users` (đăng ký, 409 nếu trùng), `POST /api/scores` (nộp điểm mock kèm token + duration), `GET /api/leaderboard?mode=mock&limit=10` (trả top 10 + kèm `myRank` nếu gửi token).
4. **Xếp hạng là pure function `lib/leaderboard.ts`:** `rankScores(entries) -> sorted`, tiêu chí score desc → duration asc → created_at asc, gộp mỗi user 1 dòng (bài tốt nhất). Có `tests/leaderboard.test.ts`.
5. **UI:** màn đăng ký 1 màn duy nhất; sau khi nộp mock hiện bảng top 10 (desktop: panel cạnh; mobile: dưới kết quả) + tab 🏆 xem mọi lúc; tên mình được highlight + dòng "Bạn đứng thứ N". Mất mạng khi nộp → giữ bài trong máy, hiện nút "Nộp lại".

## Quyết định bổ sung (chốt 2026-11-29, chủ vắng mặt → builder quyết, được sửa)

1. **Máy chủ có internet** (Docker pull image được) → cách C khả thi, server gọi Supabase cloud, 3–4 máy client chỉ cần chung LAN tới server.
2. **Project Supabase chưa có** → plan gồm bước hướng dẫn tạo project + lấy URL/key; code đọc từ ENV, chạy thiếu ENV thì API điểm báo lỗi rõ chứ không crash.
3. **Chỉ bài mock mini lên bảng** (công bằng 20 câu/10 phút). Bài luyện không tính.
4. **Quên PIN:** thêm mã admin chung (`ADMIN_CODE` trong ENV) để reset PIN qua endpoint riêng, không làm "quên PIN" tự động.
5. Xem lại sau thi: câu sai hiện đủ 3 dòng (bạn chọn / đáp án đúng / vì sao từ `explanation_vi`); câu đúng hiện gọn.

## Phần để builder quyết (my call)

- Ký tự cho phép trong nickname: chữ/số/gạch dưới/cách, 2–20 ký tự, chuẩn Unicode NFC.
- Rate-limit đăng ký kiểu đơn giản (tối đa 10 req/phút/IP) để chống spam tên.
- Docker: `SUPABASE_URL/KEY/SALT` qua `environment` trong compose, file `.env` mẫu `.env.example`, không commit key thật.
- Test: vitest cho `rankScores` + validate nickname; không test mạng thật, Supabase chỉ mock interface.
