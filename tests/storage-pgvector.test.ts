import { it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { initQuestionsTable, saveAudioFile, audioFilePath } from "../lib/storage";

afterEach(() => {
  // Dọn file test nếu còn sót
  for (const f of ["t1-sample.mp3"]) {
    try { fs.unlinkSync(path.join("data", "audio", f)); } catch { /* bỏ qua */ }
  }
});

it("initQuestionsTable tạo extension vector + bảng questions có stem_hash unique", async () => {
  const seen: string[] = [];
  const pool = { query: vi.fn(async (sql: string) => { seen.push(sql); return { rows: [] }; }) };
  await initQuestionsTable(pool as never);
  const all = seen.join("\n");
  expect(all).toMatch(/create extension/i);
  expect(all).toMatch(/vector/i);
  expect(all).toMatch(/create table if not exists questions/i);
  expect(all).toMatch(/stem_hash/);
  expect(all).toMatch(/unique/i);
  expect(all).toMatch(/embedding/);
});

it("saveAudioFile ghi file vào data/audio và trả path /audio/...", async () => {
  const urlPath = await saveAudioFile("t1-sample.mp3", Buffer.from("ID3fake-bytes"));
  expect(urlPath).toBe("/audio/t1-sample.mp3");
  expect(fs.existsSync(audioFilePath(urlPath))).toBe(true);
});

it("saveAudioFile chặn path traversal và đuôi file lạ", async () => {
  await expect(saveAudioFile("../evil.mp3", Buffer.from("x"))).rejects.toThrow();
  await expect(saveAudioFile("a/b.mp3", Buffer.from("x"))).rejects.toThrow();
  await expect(saveAudioFile("note.wav", Buffer.from("x"))).rejects.toThrow();
});
