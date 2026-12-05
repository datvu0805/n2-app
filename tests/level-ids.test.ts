// Lịch sử chống lặp (exclude) dùng chung 2 phòng → id 2 bank không được trùng nhau
// (trùng id khác nội dung sẽ loại nhầm câu mới hoặc lặp câu cũ).
import { it, expect } from "vitest";
import fs from "node:fs";

const N2_FILES = [
  "data/seed-n2-phase1.json",
  "data/seed-n2-reading.json",
  "data/seed-n2-listening.json",
  "data/seed-n2-gen.json",
  "data/seed-n2-gen-grammar.json",
];

it("không trùng id giữa bank N1 và bank N2", () => {
  const n1 = new Set<string>(
    (JSON.parse(fs.readFileSync("data/seed-n1-phase1.json", "utf8")) as Array<{ id: string }>).map((q) => q.id),
  );
  const seen = new Set<string>();
  const dup: string[] = [];
  for (const f of N2_FILES) {
    const arr = JSON.parse(fs.readFileSync(f, "utf8")) as Array<{ id: string }>;
    for (const q of arr) {
      if (n1.has(q.id) || seen.has(q.id)) dup.push(`${f}:${q.id}`);
      seen.add(q.id);
    }
  }
  expect(dup).toEqual([]);
});
