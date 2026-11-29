// Luyện phải dùng chung bank với thi: đọc/nghe có trong /api/quiz.
import { it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";

const PORT = 3763;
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
  throw new Error("server không boot kịp cho test quiz");
}, 30000);

afterAll(() => { srv?.kill(); });

async function quiz(sec: string, n = 10) {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=${sec}&n=${n}`);
  expect(r.status).toBe(200);
  return (await r.json()) as Array<{ section: string; passage?: string; transcript?: string }>;
}

it("luyện đọc trả câu reading có passage", async () => {
  const qs = await quiz("reading", 5);
  expect(qs.length).toBeGreaterThan(0);
  expect(qs.every((q) => q.section === "reading")).toBe(true);
  expect(qs.every((q) => typeof q.passage === "string" && q.passage.length > 0)).toBe(true);
});

it("luyện nghe trả câu listening có transcript", async () => {
  const qs = await quiz("listening", 5);
  expect(qs.length).toBeGreaterThan(0);
  expect(qs.every((q) => q.section === "listening")).toBe(true);
  expect(qs.every((q) => typeof q.transcript === "string" && q.transcript.length > 0)).toBe(true);
});

it("luyện tất cả bao đủ 4 kỹ năng", async () => {
  // Rút ngẫu nhiên nên gộp 3 lần rút cho chắc (xác suất hụt cả 3 lần ~ 2e-5)
  const secs = new Set<string>();
  for (let i = 0; i < 3; i++) {
    for (const q of await quiz("all", 50)) secs.add(q.section);
  }
  expect([...secs].sort()).toEqual(["grammar", "listening", "reading", "vocab"]);
});
