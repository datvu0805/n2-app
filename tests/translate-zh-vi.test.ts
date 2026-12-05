import { it, expect } from "vitest";
import fs from "node:fs";

it("translate-zh-vi handles offline ollama gracefully", async () => {
  // Script phải tồn tại và chạy được khi Ollama offline: bỏ batch lỗi, giữ map.
  expect(fs.existsSync("scripts/translate-zh-vi.mjs")).toBe(true);
  const mod = await import("../scripts/translate-zh-vi.mjs");
  expect(typeof mod.translateBatch).toBe("function");
  const out = await mod.translateBatch(["测试"], { url: "http://127.0.0.1:1", model: "none", timeoutMs: 2000 });
  expect(out).toBe(null); // offline → null, không throw
});
