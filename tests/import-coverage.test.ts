// QA pipeline import seed: chạy script thật trên fixture, kiểm tra báo cáo.
// Đỏ khi: câu reading thiếu passage lọt qua, hoặc trùng stem sau chuẩn hoá không bị bắt.
import { it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const validVocab = {
  id: "cov-v1",
  level: "N2",
  section: "vocab",
  qtype: "choice",
  stem: "「残業」を読むと？",
  choices: ["ざんぎょう", "ざんごう", "さんぎょう", "ざんきょう"],
  answer: 0,
  explanation_vi: "残業 = ざんぎょう (làm thêm giờ)",
  tags: ["reading"],
};

const readingNoPassage = {
  id: "cov-r1",
  level: "N2",
  section: "reading",
  qtype: "choice",
  stem: "Đoạn văn nói gì?",
  choices: ["A", "B", "C", "D"],
  answer: 1,
  explanation_vi: "giải thích",
  tags: ["tanbun"],
};

const listeningA = {
  id: "cov-l1",
  level: "N2",
  section: "listening",
  qtype: "choice",
  stem: "男の人は何をしますか",
  choices: ["A", "B", "C", "D"],
  answer: 2,
  explanation_vi: "giải thích",
  tags: [],
  mondai: "課題理解",
  transcript: "男：明日、会議の資料を準備します。女：お願いします。",
};

const listeningDupSpaces = {
  ...listeningA,
  id: "cov-l2",
  stem: "  男の人は  何をしますか ",
};

const grammarHanabira = {
  id: "cov-g1",
  level: "N2",
  section: "grammar",
  qtype: "choice",
  stem: "雨が降っている（　）、試合は中止だ。",
  choices: ["にもかかわらず", "ものを", "ものの", "からには"],
  answer: 0,
  explanation_vi: "〜にもかかわらず = mặc dù (tự viết, không trích Hanabira)",
  tags: ["hanabira:にもかかわらず"],
};

function runImport(arr: unknown[]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seedqa-"));
  const file = path.join(dir, "fixture.json");
  fs.writeFileSync(file, JSON.stringify(arr));
  try {
    return execFileSync("node", ["scripts/import-seed.mjs", file], { encoding: "utf8" });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

it("loại reading thiếu passage, bắt trùng stem sau chuẩn hoá, nhận grammar hanabira", () => {
  const out = runImport([validVocab, readingNoPassage, listeningA, listeningDupSpaces, grammarHanabira]);
  expect(out).toMatch(/hợp lệ: 3, lỗi: 2/);
  expect(out).toMatch(/cov-r1/);
  expect(out).toMatch(/cov-l2/);
});

it("báo coverage đủ 4 section theo NEED N2", () => {
  const out = runImport([validVocab, listeningA, grammarHanabira]);
  expect(out).toMatch(/Coverage:/);
  expect(out).toMatch(/vocab 1\/30/);
  expect(out).toMatch(/grammar 1\/21/);
  expect(out).toMatch(/listening 1\/32/);
  expect(out).toMatch(/reading 0\/24/);
});
