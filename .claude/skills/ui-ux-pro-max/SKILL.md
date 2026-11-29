---
name: ui-ux-pro-max
description: Use when designing or building any UI in the N2 app (quiz, mock test, progress, leaderboard) or when UI looks desktop-only, buttons too small, or flow confusing on phones.
---

# UI/UX Pro Max — N2 App

Core principle: phone-first, one-thumb, one-question-per-screen. If it needs two hands or reading a manual, redesign.

## Rules

1. Mobile-first 360px: layout 1 cột, touch target >= 44px, đáp án full-width, font câu hỏi >= 18px.
2. Quiz flow: 1 màn = 1 câu + timer + 4 đáp án + nút bỏ qua. Trả lời xong mới hiện giải thích, auto-next sau ~1s.
3. Mock mode: khác hẳn luyện — timer tổng trên đầu, không pause, không hiện đáp án giữa chừng, cuối mới chấm.
4. Phản hồi tức thì: đúng = xanh + rung nhẹ + XP bay lên; sai = đỏ + hiện đáp án đúng + giải thích tiếng Việt ngắn <= 2 dòng.
5. Tiếng Việt rõ, nút hành động 1 động từ: "Bắt đầu", "Tiếp tục", "Nộp bài". Không dùng từ kỹ thuật (submit, sync).
6. Tương phản: chữ/nen >= 4.5:1, không dùng màu làm kênh duy nhất (kèm icon ✅/❌ + chữ Đúng/Sai).
7. Không nút chết: nút nào hiện là bấm được. Tính năng chưa có (nghe/audio) thì ẩn hẳn, không hiện nút disabled.

## Quick check before shipping UI

- [ ] Mở ở 360px có scroll ngang không?
- [ ] Bấm được bằng 1 ngón cái?
- [ ] Hết giờ/tắt mạng giữa quiz có kẹt màn hình không?
- [ ] Người mới hiểu trong 5 giây phải bấm gì tiếp theo không?

## Example: quiz card

```html
<div class="card">
  <span class="timer">Còn 25s — câu 3/10</span>
  <p class="q">「改善」の読み方は？</p>
  <button class="choice">かいぜん</button>
  <button class="choice">かいせん</button>
  <button class="choice">がいぜん</button>
  <button class="choice">かんぜん</button>
</div>
```

Good: 1 câu, 4 nút to full-width, timer gắn với tiến độ câu.
Bad: 10 câu dồn 1 trang, nút nhỏ, timer giấu ở góc.
