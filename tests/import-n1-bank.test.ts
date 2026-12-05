import { it, expect } from "vitest";
import { parseVendorFile, toOurQuestion } from "../scripts/import-n1-bank.mjs";

const bun1 = parseVendorFile("data/vendor/kumitaku/js-bank-bun1.js");
const kumi = parseVendorFile("data/vendor/kumitaku/js-bank-kumi.js");
const tanbun = parseVendorFile("data/vendor/yomitaku/js-bank-tanbun.js");

it("parses vendor shards", () => {
  expect(bun1.length).toBeGreaterThan(100);
  expect(kumi.length).toBeGreaterThan(50);
  expect(tanbun.length).toBeGreaterThan(100);
});

it("maps bun1 item to N1 choice question", () => {
  const q = toOurQuestion(bun1[0].questions[0], bun1[0], "km");
  expect(q.level).toBe("N1");
  expect(q.section).toBe("grammar");
  expect(q.qtype).toBe("choice");
  expect(q.choices).toHaveLength(4);
  expect(q.choices[q.answer]).toBe(bun1[0].questions[0].options[bun1[0].questions[0].answer]);
  expect(q.tags).toContain("gloss:zh");
  expect(q.tags).toContain("bank:kumitaku");
});

it("maps yomitaku item with passage", () => {
  const set = tanbun[0];
  const q = toOurQuestion(set.questions[0], set, "ym");
  expect(q.section).toBe("reading");
  expect(q.passage).toBe(set.passage);
  expect(q.passage.length).toBeGreaterThan(50);
  expect(q.tags).toContain("bank:yomitaku");
});

it("disambiguates template stems with set title", () => {
  const a = toOurQuestion(kumi[0].questions[0], kumi[0], "km");
  const b = toOurQuestion(kumi[1].questions[0], kumi[1], "km");
  if (kumi[0].questions[0].q === kumi[1].questions[0].q) expect(a.stem).not.toBe(b.stem);
  expect(a.stem).toContain(kumi[0].title);
  const r = toOurQuestion(tanbun[0].questions[0], tanbun[0], "ym");
  expect(r.stem).toContain(tanbun[0].title);
  const same1 = toOurQuestion(kumi[4].questions[0], kumi[4], "km");
  const same2 = toOurQuestion(kumi[4].questions[5], kumi[4], "km");
  expect(same1.stem).not.toBe(same2.stem);
});
it("maps kumi assembly to choice with mondai", () => {
  const set = kumi[0];
  const raw = set.questions[0];
  const q = toOurQuestion(raw, set, "km");
  expect(q.mondai).toBe("組み立て");
  expect(q.stem).toContain("＊");
  expect(q.choices[q.answer]).toBe(raw.options[raw.answer]);
});
