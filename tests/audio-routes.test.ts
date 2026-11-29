// Kiểm thử tích hợp route audio trên server thật (không mock server):
// - C1: GET /audio/:file phải phục vụ file đã lưu (từng 404 do import nhầm module)
// - I1: POST /api/audio khi VOICEVOX tắt phải 503 nhanh, không treo
import { it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { saveAudioFile } from "../lib/storage";

const PORT = 3761;
const FILE = "routetest-file.mp3";
let srv: ChildProcess | null = null;

beforeAll(async () => {
  await saveAudioFile(FILE, Buffer.from("ID3test-bytes"));
  srv = spawn("node", ["server.js"], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: "pipe",
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (r.ok) return;
    } catch { /* chưa lên */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("server không boot kịp cho test route");
}, 30000);

afterAll(() => {
  srv?.kill();
  try { fs.unlinkSync(path.join("data", "audio", FILE)); } catch { /* bỏ qua */ }
});

it("GET /audio/:file phục vụ file đã lưu (không 404)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/audio/${FILE}`);
  expect(r.status).toBe(200);
  expect(r.headers.get("content-type")).toMatch(/audio\/mpeg/);
  expect((await r.arrayBuffer()).byteLength).toBeGreaterThan(0);
});

it("POST /api/audio transcript khi VOICEVOX tắt trả 503 rõ ràng", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/audio`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ transcript: "câu chưa từng cache " + Date.now() }),
  });
  expect(r.status).toBe(503);
  expect((await r.json() as { error_vi: string }).error_vi).toBeTruthy();
}, 30000);

it("POST /api/audio turns trả 503 rõ ràng khi VOICEVOX tắt", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/audio`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ turns: [{ speaker: "A", text: "hội thoại chưa cache " + Date.now() }] }),
  });
  expect(r.status).toBe(503);
}, 30000);
