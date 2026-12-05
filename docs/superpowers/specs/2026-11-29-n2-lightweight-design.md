# N2 Lightweight App — Design (2026-11-29)

## Intent & why
- Mục tiêu số 1: người dùng đỗ N2 (tự học, vài người dùng). Công nghệ phục vụ học, không phô diễn.
- Hiện trạng: repo `exam-room` là Node app + Postgres 16 + Supabase seed + Kuromoji + leaderboard test. Chưa có Java, vector, AI, audio.
- Quyết định từ brainstorming: ưu tiên **RAM/ổ thấp nhất** → chọn hướng A gọn, tạm bỏ ràng buộc "Java bắt buộc".

## Goals
- Đủ 4 kỹ năng N2, chuẩn + chính xác: từ vựng/Kanji, ngữ pháp, đọc hiểu, nghe hiểu.
- Đề + giải thích + audio nghe chạy local, miễn phí.
- 1 máy cá nhân (8GB RAM) chạy được toàn bộ bằng 1 `docker-compose up`.
- Dữ liệu N2 có QA: validate + dedup + coverage như pipeline seed hiện có.

## Non-goals / Anti-goals
- Non-goals (làm sau): scale nhiều user, Kafka async, Valkey cache/phiên thi, MinIO S3, BGE-M3 riêng, Sudachi Java.
- Anti-goals: dựng 10 service nặng trước khi học được; AI bịa đáp án/giải thích sai; audio giọng robot khó nghe không kiểm soát.

## Constraints
- Vài người dùng, máy yếu, ổ ít → mỗi service thêm phải biện minh RAM/ổ.
- Offline-first/local-first: Ollama + VOICEVOX chạy local, không phụ thuộc API trả phí.
- Chính xác > phong phú: nguồn N2 phải có kiểm chứng (OpenJLPT, JMdict, KANJIDIC2, Tatoeba có lọc, Hanabira ngữ pháp).

## Approaches considered
- **A. Gọn để học ngay (CHỌN):** giữ Next.js + TS + Node API hiện có + Postgres + pgvector; import bằng script Node/Batch nhẹ hiện có; gọi Ollama (Qwen3 4B Q4) + VOICEVOX + FFmpeg trực tiếp; audio lưu volume local; giữ Kuromoji (JS, nhẹ) thay Sudachi.
  - RAM ~4-6GB, ổ ~8-12GB. Nhanh vào học, dễ QA.
- **B. Full enterprise:** Java 21 + Spring Boot + Spring AI/Batch + Kafka + Valkey + MinIO + Sudachi + BGE-M3. Đúng bảng gốc nhưng ~16GB+ RAM, hàng chục GB model/audio, chậm.
  - Loại vì vi phạm ưu tiên RAM/ổ thấp nhất.
- **C. Hybrid:** giữ Java bắt buộc, hoãn Kafka/Valkey/MinIO. Vẫn nặng JVM + Sudachi + Spring, RAM ~8-10GB.
  - Loại vì vẫn nặng hơn A mà không giúp đỗ N2 nhanh hơn.

## Design (hướng A)
- **Frontend:** Next.js + TypeScript hiện có (luyện thi, mock test, leaderboard đã có test).
- **DB:** Postgres 16 + pgvector (1 container). Schema hiện có + thêm bảng: `questions` (có embedding `vector(384/768)`), `choices`, `explanations`, `audio_files` (path local + hash), `study_results`. RAG/chống trùng: pgvector cosine similarity trên embedding do Ollama tạo (nomic-embed-text hoặc Qwen embedding), ngưỡng trùng ~0.93 + dedup chính xác bằng hash chuẩn hoá.
- **Dữ liệu (pipeline seed hiện có mở rộng):**
  - Từ vựng: JMdict + OpenJLPT lọc N2 (~6.000 từ).
  - Kanji: KANJIDIC2 lọc N2 (~370 chữ) + reading từ Kuromoji QA.
  - Ngữ pháp: Hanabira (mẫu N2 ~200) + ví dụ Tatoeba đã lọc (chỉ câu có audio/transcript tin cậy, bỏ câu máy dịch).
  - Đọc/nghe: OpenJLPT + Tatoeba + script sinh đề; mọi câu sinh ra phải qua bước QA (validate schema, dedup, coverage N2, kiểm tra reading bằng Kuromoji).
- **AI local:** 1 container Ollama, model duy nhất `qwen3:4b-instruct-q4_K_M` (~2.5GB) vừa sinh đề vừa giải thích; embedding dùng `nomic-embed-text` (~270MB) thay BGE-M3 nặng. Không chạy 2 LLM cùng lúc để tiết kiệm RAM.
- **Audio:** 1 container VOICEVOX (1 speaker N2 rõ, ví dụ `zundamon` hoặc speaker chuẩn, tốc độ 0.95-1.0), FFmpeg ghép hội thoại trong Node (đã có trong image), lưu `data/audio/*.mp3` trên volume local + trừu tượng `storage/` để sau gắn MinIO không sửa code.
- **Batch:** dùng `scripts/fix-seed.mjs` + `tests/seed.test.ts` hiện có thay Spring Batch; sinh đề hàng loạt chạy thủ công `npm run seed:batch -- --size 50`, không daemon thường trực.
- **Triển khai:** 4 container: `db`, `n2-app`, `ollama`, `voicevox`. Không Kafka/Valkey/MinIO. `docker-compose up --build` là chạy.

## Builder leeway
- Builder tự chọn: tên model Ollama cụ thể nếu Qwen3 4B quá yếu (được lên 8B nếu máy chịu được), speaker VOICEVOX cụ thể, ngưỡng similarity 0.90-0.95, chunk embedding cho đọc hiểu.
- Không tự ý thêm service mới (Java/Kafka/Valkey/MinIO/Sudachi/BGE-M3) khi chưa được duyệt.

## Open for owner approval
- Đồng ý bỏ "Java bắt buộc" giai đoạn này, quay lại Java chỉ khi cần scale?
- Đồng ý dùng Kuromoji thay Sudachi + nomic-embed thay BGE-M3 để nhẹ?
- Audio lưu local thay MinIO giai đoạn đầu?
