// Loader lộ trình lớp N1: đọc + validate schema, sai shape thì throw rõ tên field.
import { it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadCurriculum } from "../lib/curriculum";

function writeTmp(obj: unknown): string {
  const fp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "curr-")), "c.json");
  fs.writeFileSync(fp, JSON.stringify(obj), "utf8");
  return fp;
}

const good = [
  { id: "n1-l01", index: 1, title: "Buổi 1", section: "vocab", goals_vi: ["g1"], lesson_vi: "bài", example_ids: [], homework: { count: 5, section: "vocab", hard: 0.3 } },
  { id: "n1-l02", index: 2, title: "Buổi 2", section: "grammar", goals_vi: ["g2"], lesson_vi: "bài 2", example_ids: [], homework: { count: 5, section: "grammar", hard: 0.3 } },
];

it("đọc được JSON hợp lệ: giữ số buổi, index tăng dần, id unique", () => {
  const lessons = loadCurriculum(writeTmp(good));
  expect(lessons).toHaveLength(2);
  expect(lessons.map((l) => l.index)).toEqual([1, 2]);
  expect(new Set(lessons.map((l) => l.id)).size).toBe(2);
});

it("thiếu lesson_vi thì throw Error nhắc tên field", () => {
  const bad = [{ ...good[0] }];
  delete (bad[0] as Record<string, unknown>).lesson_vi;
  expect(() => loadCurriculum(writeTmp(bad))).toThrow(/lesson_vi/);
});
