# Verify checklist — N2 lightweight (hướng A + hội thoại đa giọng)

Chạy tay sau mỗi lần đổi compose/seed. Máy mục tiêu: 8GB RAM.

## Lần đầu (tải model AI, ~3GB)

```bash
docker compose up -d ollama
docker exec n2-ollama ollama pull qwen3:4b-instruct-q4_K_M
docker exec n2-ollama ollama pull nomic-embed-text
```

Nếu máy yếu: chỉ pull `nomic-embed-text` trước (giải thích AI sẽ fallback
về câu có sẵn, app vẫn chạy).

## Khởi động full

```bash
cp .env.example .env   # rồi đổi mật khẩu/admin code
docker compose up --build
```

Kỳ vọng: 5 container chạy — `n2-db`, `n2-app`, `n2-ollama`, `n2-voicevox`
(+ `n2-tunnel` có sẵn từ trước để chia sẻ link học chung).
RAM lúc nghỉ khoảng 4–6GB (Ollama ngốn nhiều nhất khi đang sinh đề).

## Kiểm tra nhanh

```bash
npx vitest run
node scripts/import-seed.mjs data/seed-extra.json   # dry-run: chỉ báo lỗi, không ghi
curl http://localhost:3000/health                    # {"ok":true}
curl http://localhost:3000/api/exam | head -c 500    # xem coverage 30/21/24/32
curl -X POST http://localhost:3000/api/audio \
  -H 'content-type: application/json' \
  -d '{"turns":[{"speaker":"A","text":"明日の会議、何時から？"},{"speaker":"B","text":"十時からです。"}]}'
# → {"audio_url":"/audio/aud-<sha1>.mp3"} rồi mở URL đó nghe 2 giọng khác nhau
```

## Khi thêm seed mới

```bash
node scripts/import-seed.mjs data/seed-extra.json --apply --into data/seed-n2-phase1.json --prefix batch1
npx vitest run tests/seed.test.ts
```

Quy tắc: câu nào báo `trùng stem sau chuẩn hoá` thì xem lại — có thể chỉ
khác khoảng trắng mà cùng ý, đừng cố nhập cho đủ số lượng.

> Giới hạn đã biết: dedup trong `import-seed` chỉ bắt trùng **khác khoảng
> trắng/hoa-thường**. Trùng paraphrase đổi từ (vd 彼は学生だ / 彼が学生だ)
> không bị chặn lúc import — `isParaphraseDuplicate` trong `lib/ai.ts`
> (ngưỡng cosine 0.93 qua Ollama embedding) để dành cho bước QA hàng loạt
> có AI, chưa đấu vào import để giữ import chạy offline được.

## Sự cố thường gặp

- `audio unavailable` (503): VOICEVOX chưa lên — `docker compose logs voicevox`.
- Giải thích AI chung chung: Ollama chưa pull model — xem lại bước Lần đầu.
- Hết RAM khi sinh đề: dừng voicevox tạm (`docker compose stop voicevox`),
  sinh đề xong bật lại.
