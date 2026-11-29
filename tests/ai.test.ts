import { it, expect, vi, afterEach } from "vitest";
import type { Question } from "../lib/questions";
import { explainAnswer, isParaphraseDuplicate, generateVariant } from "../lib/ai";

const q: Question = {
  id: "ai-t1",
  level: "N2",
  section: "vocab",
  qtype: "choice",
  stem: "「残業」を読むと？",
  choices: ["ざんぎょう", "ざんごう", "さんぎょう", "ざんきょう"],
  answer: 0,
  explanation_vi: "残業 = ざんぎょう (làm thêm giờ)",
  tags: ["reading"],
};

afterEach(() => vi.unstubAllGlobals());

const okJson = (obj: unknown) => ({ ok: true, json: async () => obj });

it("isParaphraseDuplicate true khi embedding gần giống nhau", async () => {
  // Hai lần gọi embed: lần 1 trả [1,0,0], lần 2 trả gần giống
  const vecs = [[1, 0, 0], [0.99, 0.01, 0]];
  let i = 0;
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ embedding: vecs[i++] })));
  expect(await isParaphraseDuplicate("彼は学生だ", "彼が学生だ")).toBe(true);
});

it("isParaphraseDuplicate false khi khác ý, và false khi Ollama tắt", async () => {
  const vecs = [[1, 0, 0], [0, 1, 0]];
  let i = 0;
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ embedding: vecs[i++] })));
  expect(await isParaphraseDuplicate("彼は学生だ", "明日は雨だ")).toBe(false);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
  expect(await isParaphraseDuplicate("a", "b")).toBe(false);
});

it("explainAnswer fallback về explanation_vi khi Ollama tắt", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connection refused"); }));
  const t0 = Date.now();
  expect(await explainAnswer(q)).toBe(q.explanation_vi);
  expect(Date.now() - t0).toBeLessThan(9000);
});

it("explainAnswer timeout cũng fallback, không treo", async () => {
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: { signal?: AbortSignal }) =>
    new Promise((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("aborted")))),
  ));
  const t0 = Date.now();
  expect(await explainAnswer(q, { timeoutMs: 120 })).toBe(q.explanation_vi);
  expect(Date.now() - t0).toBeLessThan(9000);
});

it("explainAnswer dùng câu trả lời của AI khi Ollama chạy", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ response: " Vì 残業 đọc là ざんぎょう. " })));
  expect(await explainAnswer(q)).toBe("Vì 残業 đọc là ざんぎょう.");
});

it("generateVariant giữ answer và đủ 4 choices; lỗi thì trả câu gốc", async () => {
  vi.stubGlobal("fetch", vi.fn(async () =>
    okJson({ response: JSON.stringify({ stem: "Cách đọc của「残業」 là?", choices: ["ざんぎょう", "ざんごう", "さんぎょう", "ざんきょう"], answer: 0 }) }),
  ));
  const v = await generateVariant(q);
  expect(v.answer).toBe(q.answer);
  expect(v.choices).toHaveLength(4);
  expect(v.stem).not.toBe(q.stem);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
  expect(await generateVariant(q)).toEqual(q);
});

it("generateVariant dùng answer do AI trả về (kể cả khi đảo thứ tự)", async () => {
  vi.stubGlobal("fetch", vi.fn(async () =>
    okJson({ response: JSON.stringify({ stem: "Cách đọc của「残業」は？", choices: ["ざんごう", "さんぎょう", "ざんぎょう", "ざんきょう"], answer: 2 }) }),
  ));
  const v = await generateVariant(q);
  expect(v.answer).toBe(2);
  expect(v.choices[2]).toBe("ざんぎょう");
});

it("generateVariant answer ngoài 0-3 thì giữ câu gốc", async () => {
  vi.stubGlobal("fetch", vi.fn(async () =>
    okJson({ response: JSON.stringify({ stem: "Câu mới?", choices: ["a", "b", "c", "d"], answer: 9 }) }),
  ));
  expect(await generateVariant(q)).toEqual(q);
});

it("explainAnswer fallback khi AI nhắc đáp án khác với đáp án đúng", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ response: "Đáp án đúng là ざんごう vì nghe giống." })));
  expect(await explainAnswer(q)).toBe(q.explanation_vi);
});

it("explainAnswer dùng câu AI khi nhắc đúng đáp án, không nhắc đáp án khác", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => okJson({ response: "Vì 残業 đọc là ざんぎょう." })));
  expect(await explainAnswer(q)).toBe("Vì 残業 đọc là ざんぎょう.");
});
