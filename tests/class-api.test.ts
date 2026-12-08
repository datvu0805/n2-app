// API lớp N1: spawn server thật, không cần DATABASE_URL.
import { it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";

const PORT = 3764;
let srv: ChildProcess | null = null;

beforeAll(async () => {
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
  throw new Error("server không boot kịp cho test class");
}, 30000);

afterAll(() => { srv?.kill(); });

it("GET /api/curriculum không token → bị chặn ở cổng auth/DB (401/503, không 404/500)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/curriculum`);
  expect([401, 503]).toContain(r.status);
});

it("GET /api/curriculum token bừa → 401 hoặc 503, không 500", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/curriculum?token=bua`);
  expect([401, 503]).toContain(r.status);
});

it("POST /api/lesson/homework không token → bị chặn ở cổng (401/503, không 500)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/lesson/homework`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "bua", lesson_id: "n1-l01", question_ids: [], answers: [] }),
  });
  expect([401, 503]).toContain(r.status);
});

it("GET /api/lesson không token → bị chặn ở cổng (401/503, không 500)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/lesson?id=n1-l01`);
  expect([401, 503]).toContain(r.status);
});

it("POST /api/lesson/chat không token → bị chặn ở cổng (401/503, không 500)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/lesson/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "bua", lesson_id: "n1-l01", message: "xin chào" }),
  });
  expect([401, 503]).toContain(r.status);
});
