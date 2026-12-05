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

async function quiz(sec: string, n = 10, mode = "") {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=${sec}&n=${n}${mode ? `&mode=${mode}` : ""}`);
  expect(r.status).toBe(200);
  return (await r.json()) as Array<{ section: string; mondai?: string; passage?: string; transcript?: string }>;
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

it("luyện tất cả chia đều 4 kỹ năng (xác định, không rút ngẫu nhiên)", async () => {
  const qs = await quiz("all", 10);
  const c = (s: string) => qs.filter((q) => q.section === s).length;
  expect(qs).toHaveLength(10);
  expect([c("vocab"), c("grammar"), c("reading"), c("listening")]).toEqual([3, 3, 2, 2]);
});

it("mặc định (sát đề N1) loại 表記 và 聞き取り", async () => {
  const v = await quiz("vocab", 50);
  expect(v.length).toBeGreaterThan(0);
  expect(v.every((q) => q.mondai !== "表記")).toBe(true);
  const l = await quiz("listening", 50);
  expect(l.length).toBeGreaterThan(0);
  expect(l.every((q) => q.mondai !== "聞き取り")).toBe(true);
});

it("mode=all giữ toàn bank (kể cả ngoài đề)", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=10&mode=all`);
  expect(r.status).toBe(200);
});

it("level=n2 trả câu N2 (phòng riêng), mặc định vẫn N1", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=10&level=n2`);
  expect(r.status).toBe(200);
  const qs = (await r.json()) as Array<{ level: string }>;
  expect(qs.length).toBeGreaterThan(0);
  expect(qs.every((q) => q.level === "N2")).toBe(true);
  const r1 = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=5`);
  const n1 = (await r1.json()) as Array<{ level: string }>;
  expect(n1.every((q) => q.level === "N1")).toBe(true);
});

it("phòng thi N1 đúng cấu trúc 70/34", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/exam?level=n1`);
  expect(r.status).toBe(200);
  const paper = (await r.json()) as {
    sections: Array<{ key: string; questions: Array<{ level: string }> }>;
    coverage: Record<string, { need: number; have: number }>;
  };
  expect(paper.sections.find((s) => s.key === "s1")!.questions.length).toBe(70);
  expect(paper.sections.find((s) => s.key === "s2")!.questions.length).toBe(34);
  expect(paper.sections.flatMap((s) => s.questions).every((q) => q.level === "N1")).toBe(true);
  expect(paper.coverage.vocab).toMatchObject({ need: 25, have: 25 });
});

it("phòng thi N2 đúng cấu trúc 75/32", async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/exam?level=n2`);
  expect(r.status).toBe(200);
  const paper = (await r.json()) as {
    sections: Array<{ key: string; questions: unknown[] }>;
    coverage: Record<string, { need: number; have: number }>;
  };
  const s1 = paper.sections.find((s) => s.key === "s1")!;
  const s2 = paper.sections.find((s) => s.key === "s2")!;
  expect(s1.questions.length).toBe(75);
  expect(s2.questions.length).toBe(32);
  expect(paper.coverage.vocab).toMatchObject({ need: 30 });
});

it("hard=0 toàn câu vừa, hard=1 toàn câu khó (đủ bank)", async () => {
  const r0 = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=10&hard=0`);
  const easy = (await r0.json()) as Array<{ tags: string[] }>;
  expect(easy.every((x) => !(x.tags || []).some((t) => /hard/i.test(t)))).toBe(true);
  const r1 = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=10&hard=1`);
  const hard = (await r1.json()) as Array<{ tags: string[] }>;
  expect(hard.every((x) => (x.tags || []).some((t) => /hard/i.test(t)))).toBe(true);
});

it("repeatP=0 loại câu đã gặp (exclude), mặc định cho lặp lại ít", async () => {
  const first = await quiz("vocab", 10);
  const seen = first.map((q: any) => q.id).join(",");
  const r = await fetch(`http://127.0.0.1:${PORT}/api/quiz?section=vocab&n=10&exclude=${encodeURIComponent(seen)}&repeatP=0`);
  expect(r.status).toBe(200);
  const again = (await r.json()) as Array<{ id: string }>;
  const overlap = again.filter((q) => seen.split(",").includes(q.id));
  expect(overlap).toHaveLength(0);
});
