# Supabase cho bảng xếp hạng (5 phút)

1. Vào https://supabase.com → **New project** (gói free) → đặt tên `n2-app` → chờ tạo xong.
2. Mở **SQL Editor** → **New query** → dán toàn bộ `supabase/schema.sql` → **Run**.
3. Vào **Project Settings → API**: copy **Project URL** → `SUPABASE_URL`, **service_role key** → `SUPABASE_KEY`
   (service_role chỉ nằm trên server, không đưa vào code client).
4. Điền 4 biến vào file `.env` (copy từ `.env.example`, KHÔNG commit `.env`):
   `SUPABASE_URL`, `SUPABASE_KEY`, `PIN_SALT` (chuỗi ngẫu nhiên), `ADMIN_CODE` (mã reset PIN).
5. Chạy `docker compose up -d --build`, thử đăng ký 1 tên trên app.
