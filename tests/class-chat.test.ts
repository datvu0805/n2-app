// chatLesson: hỏi đáp AI trong buổi học — pass qua Ollama, lỗi/timeout thì fallback.
import { it, expect, vi, afterEach } from "vitest";
import { chatLesson } from "../lib/ai";

afterEach(() => vi.unstubAllGlobals());

const okJson = (obj: unknown) => ({ ok: true, json: async () => obj });

it("Ollama trả lời → text đúng, fallback false", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ response: "ざるを得ない là mẫu buộc phải làm." })));
  const r = await chatLesson("ngữ cảnh buổi 7", "ざるを得ない là gì?");
  expect(r.fallback).toBe(false);
  expect(r.text).toContain("ざるを得ない");
});

it("Ollama tắt → fallback true, text tiếng Việt không rỗng", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connection refused"); }));
  const r = await chatLesson("ngữ cảnh", "câu hỏi?");
  expect(r.fallback).toBe(true);
  expect(r.text.trim().length).toBeGreaterThan(0);
});

it("Ollama treo → vẫn hồi đáp trong 12s (timeout 8s)", async () => {
  // Stub mô phỏng fetch thật: abort signal → promise reject.
  vi.stubGlobal("fetch", vi.fn((_url: unknown, opts?: { signal?: AbortSignal }) =>
    new Promise((_, rej) => {
      if (opts?.signal?.aborted) rej(new Error("aborted"));
      opts?.signal?.addEventListener("abort", () => rej(new Error("aborted")), { once: true });
    })));
  const t0 = Date.now();
  const r = await chatLesson("ngữ cảnh", "câu hỏi?", { timeoutMs: 8000 });
  expect(Date.now() - t0).toBeLessThan(12000);
  expect(r.fallback).toBe(true);
}, 15000);
