// Pin hạ tầng nhẹ: compose đủ service AI/audio, env mẫu đủ biến.
// Đây là test lái RED của Task 5: hiện tại compose thiếu ollama/voicevox,
// .env.example thiếu biến AI → phải đỏ trước khi sửa compose.
import { it, expect } from "vitest";
import fs from "node:fs";

const compose = fs.readFileSync("docker-compose.yml", "utf8");
const envExample = fs.readFileSync(".env.example", "utf8");

it("compose có db pgvector + n2-app + ollama + voicevox", () => {
  expect(compose).toMatch(/image:\s*pgvector\/pgvector:pg16/);
  expect(compose).toMatch(/^\s{2}n2-app:/m);
  expect(compose).toMatch(/^\s{2}ollama:/m);
  expect(compose).toMatch(/ollama\/ollama/);
  expect(compose).toMatch(/^\s{2}voicevox:/m);
  expect(compose).toMatch(/voicevox/i);
});

it("n2-app thấy được Ollama/VOICEVOX qua env, phụ thuộc db", () => {
  const appBlock = compose.slice(compose.indexOf("n2-app:"));
  expect(appBlock).toMatch(/OLLAMA_URL/);
  expect(appBlock).toMatch(/VOICEVOX_URL/);
  expect(compose).not.toMatch(/kafka|valkey|minio/i);
});

it(".env.example đủ biến AI/audio mẫu", () => {
  for (const k of ["OLLAMA_MODEL", "EMBED_MODEL", "VOICEVOX_SPEAKER", "VOICEVOX_SPEAKERS", "VOICEVOX_URL", "OLLAMA_URL"]) {
    expect(envExample).toContain(k);
  }
});
