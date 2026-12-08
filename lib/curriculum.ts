// Đọc + validate lộ trình lớp N1. Sai shape → throw rõ tên field;
// server bắt lỗi này lúc boot (log + dùng rỗng, không crash).
import fs from "node:fs";

export interface HomeworkRule { count: number; section: string; hard: number }
export interface Lesson {
  id: string; index: number; title: string;
  section: "vocab" | "grammar" | "reading" | "listening";
  goals_vi: string[]; lesson_vi: string; example_ids: string[];
  homework: HomeworkRule;
}

const SECTIONS = ["vocab", "grammar", "reading", "listening"];

function fail(field: string): never {
  throw new Error(`curriculum sai shape: thieu/sai "${field}"`);
}

export function loadCurriculum(filePath: string): Lesson[] {
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!Array.isArray(raw)) fail("root (phai la mang)");
  const lessons = raw.map((l, i) => {
    if (!l || typeof l !== "object") fail(`buoi[${i}]`);
    if (typeof l.id !== "string" || !l.id) fail(`buoi[${i}].id`);
    if (!Number.isInteger(l.index)) fail(`${l.id}.index`);
    if (typeof l.title !== "string" || !l.title) fail(`${l.id}.title`);
    if (!SECTIONS.includes(l.section)) fail(`${l.id}.section`);
    if (!Array.isArray(l.goals_vi)) fail(`${l.id}.goals_vi`);
    if (typeof l.lesson_vi !== "string" || !l.lesson_vi.trim()) fail(`${l.id}.lesson_vi`);
    if (!Array.isArray(l.example_ids)) fail(`${l.id}.example_ids`);
    const h = l.homework;
    if (!h || typeof h !== "object" || !Number.isInteger(h.count) || typeof h.section !== "string"
      || typeof h.hard !== "number" || h.hard < 0 || h.hard > 1) fail(`${l.id}.homework`);
    return l as Lesson;
  });
  const ids = new Set(lessons.map((l: Lesson) => l.id));
  if (ids.size !== lessons.length) fail("id (trung nhau)");
  lessons.forEach((l: Lesson, k: number) => { if (l.index !== k + 1) fail(`${l.id}.index (phai tang dan 1..N)`); });
  return lessons;
}
