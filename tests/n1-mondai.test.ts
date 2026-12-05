import { it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";

const files = [
  "data/seed-n1-paraphrase.json",
  "data/seed-n1-usage.json",
  "data/seed-n1-discourse.json",
  "data/seed-n1-lm5.json",
];

it("new mondai banks exist with minimum counts and all valid", async () => {
  const fs = await import("node:fs");
  const min: Record<string, number> = {
    "data/seed-n1-paraphrase.json": 50,
    "data/seed-n1-usage.json": 50,
    "data/seed-n1-discourse.json": 50,
    "data/seed-n1-lm5.json": 8,
  };
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(f, "utf8"));
    expect(arr.length).toBeGreaterThanOrEqual(min[f]);
    for (const q of arr) validateQuestion(q);
  }
});

it("mondai labels match the N1 blueprint", async () => {
  const fs = await import("node:fs");
  const pp = JSON.parse(fs.readFileSync("data/seed-n1-paraphrase.json", "utf8"));
  expect(pp.every((q: any) => q.mondai === "言い換え" && q.section === "vocab")).toBe(true);
  const us = JSON.parse(fs.readFileSync("data/seed-n1-usage.json", "utf8"));
  expect(us.every((q: any) => q.mondai === "用法" && q.section === "vocab")).toBe(true);
  const dc = JSON.parse(fs.readFileSync("data/seed-n1-discourse.json", "utf8"));
  expect(dc.every((q: any) => q.mondai === "文章の文法" && q.section === "grammar" && typeof q.passage === "string")).toBe(true);
  const lm = JSON.parse(fs.readFileSync("data/seed-n1-lm5.json", "utf8"));
  expect(lm.every((q: any) => ["統合理解", "概要理解"].includes(q.mondai) && q.section === "listening" && typeof q.transcript === "string")).toBe(true);
});
