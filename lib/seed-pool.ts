// Lọc seed lúc boot server: câu không chuẩn (thiếu passage/transcript,
// answer ngoài 0-3...) bị loại + log, không để lọt vào phòng thi.
import { validateQuestion, type Question } from "./questions.ts";

export function cleanPool(arr: unknown): { valid: Question[]; dropped: number } {
  if (!Array.isArray(arr)) return { valid: [], dropped: 0 };
  const valid: Question[] = [];
  let dropped = 0;
  for (const q of arr) {
    try {
      valid.push(validateQuestion(q));
    } catch {
      dropped++;
    }
  }
  return { valid, dropped };
}
