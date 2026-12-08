// Logic thuần lớp N1 (không DB, không network): mở khóa buổi,
// rút weak_tags từ câu sai, chọn bài tập thích ứng, dựng ngữ cảnh chat.
import type { Question } from "./questions";
import type { HomeworkRule, Lesson } from "./curriculum";
import { pickQuiz } from "./quiz.ts";
import { isN1Mondai } from "./exam.ts";

// Chấm bài tập: tra đáp án từ bank theo id; id lạ → bỏ qua câu;
// đáp án không phải số nguyên trong khoảng choices → tính sai. Không throw.
export function gradeHomework(
  bank: Pick<Question, "id" | "answer" | "choices">[],
  questionIds: string[],
  answers: (number | null)[],
): { score: number; total: number; perQuestion: boolean[]; gradedIds: string[] } {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const perQuestion: boolean[] = [];
  const gradedIds: string[] = [];
  questionIds.forEach((id, i) => {
    const q = byId.get(id);
    if (!q) return; // id lạ/bịa → bỏ qua, không 500
    const a = answers[i];
    const ok = Number.isInteger(a) && (a as number) >= 0 && (a as number) < q.choices.length && a === q.answer;
    perQuestion.push(ok);
    gradedIds.push(id);
  });
  return { score: perQuestion.filter(Boolean).length, total: perQuestion.length, perQuestion, gradedIds };
}

// Buổi 1 luôn mở; buổi k>1 mở khi buổi k-1 đã done.
export function isUnlocked(
  doneIds: Set<string>,
  lessons: Pick<Lesson, "id" | "index">[],
  index: number,
): boolean {
  if (index <= 1) return true;
  const prev = lessons.find((l) => l.index === index - 1);
  if (!prev) return false;
  return doneIds.has(prev.id);
}

// Gom tags của câu sai: unique, tối đa 10 (giữ thứ tự xuất hiện).
// Bỏ tag xuất xứ bank (bank:, import:, gloss:) — chỉ giữ tag ngữ nghĩa
// vì weak_tags dùng để kèm đúng điểm yếu, không phải để truy vết nguồn câu.
const NOISE_TAG = /^(bank|import|gloss):/;
export function extractWeakTags(
  questions: Pick<Question, "id" | "tags">[],
  perQuestion: boolean[],
): string[] {
  const out: string[] = [];
  questions.forEach((q, i) => {
    if (perQuestion[i]) return;
    for (const t of q.tags || []) {
      if (NOISE_TAG.test(t)) continue;
      if (!out.includes(t)) out.push(t);
    }
  });
  return out.slice(0, 10);
}

// Chọn bài tập: lọc đúng section + mondai N1, điều chỉnh tỉ lệ khó
// theo điểm bài trước (thấp −0.15, cao +0.15, kẹp trong [0,1]).
export function pickHomework(
  bank: Question[],
  rule: HomeworkRule,
  seenIds: Set<string> = new Set(),
  _weakTags: string[] = [],
  prevScoreRatio: number | null = null,
): Question[] {
  const pool = bank.filter((q) => q.section === rule.section && isN1Mondai(q.section, (q as { mondai?: string }).mondai));
  let hard = rule.hard;
  if (prevScoreRatio !== null && Number.isFinite(prevScoreRatio)) {
    hard += prevScoreRatio >= 0.8 ? 0.15 : prevScoreRatio < 0.5 ? -0.15 : 0;
  }
  hard = Math.min(1, Math.max(0, hard));
  return pickQuiz(pool, rule.section, rule.count, seenIds, 0.05, hard);
}

// Chấm bài tập về nhà (thuần, không DB): kiểm tra buổi tồn tại + mở khóa,
// chấm theo đúng thứ tự câu client gửi (id lạ → null giữ chỗ, không lệch mảng),
// toàn id lạ/rỗng → 400 (không mở khóa oan). Route chỉ việc upsert + trả lời.
export function submitHomework(
  bank: Pick<Question, "id" | "answer" | "choices" | "tags">[],
  lessons: Pick<Lesson, "id" | "index">[],
  doneIds: Set<string>,
  lessonId: unknown,
  questionIds: unknown,
  answers: unknown,
): { status: 200; body: { score: number; total: number; perQuestion: (boolean | null)[]; gradedIds: string[]; weak: string[] } }
  | { status: 400 | 403 | 404; body: { error_vi: string } } {
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) return { status: 404, body: { error_vi: "Không thấy buổi này." } };
  if (!isUnlocked(doneIds, lessons, lesson.index)) {
    return { status: 403, body: { error_vi: "Học xong buổi trước để mở buổi này." } };
  }
  if (!Array.isArray(questionIds) || !Array.isArray(answers)) {
    return { status: 400, body: { error_vi: "Thiếu bài làm, thử nộp lại." } };
  }
  const byId = new Map(bank.map((q) => [q.id, q]));
  const perQuestion: (boolean | null)[] = [];
  const gradedIds: string[] = [];
  const gradedQs: Pick<Question, "id" | "answer" | "choices" | "tags">[] = [];
  const gradedOk: boolean[] = [];
  (questionIds as unknown[]).forEach((rawId, i) => {
    const q = byId.get(String(rawId));
    if (!q) { perQuestion.push(null); return; } // id lạ/bịa → giữ chỗ, không lệch
    const a = (answers as unknown[])[i];
    const ok = Number.isInteger(a) && (a as number) >= 0 && (a as number) < q.choices.length && a === q.answer;
    perQuestion.push(ok);
    gradedIds.push(q.id);
    gradedQs.push(q);
    gradedOk.push(ok);
  });
  if (!gradedIds.length) {
    return { status: 400, body: { error_vi: "Bài làm không khớp với buổi này, mở lại bài rồi nộp." } };
  }
  const weak = extractWeakTags(gradedQs, gradedOk);
  return { status: 200, body: { score: gradedOk.filter(Boolean).length, total: gradedOk.length, perQuestion, gradedIds, weak } };
}
export function buildChatContext(
  lesson: Pick<Lesson, "id" | "title" | "section" | "lesson_vi">,
  weakTags: string[],
  recent: { role: string; content: string }[],
): string {
  const weak = weakTags.length
    ? `Học viên này hay sai ở: ${weakTags.join(", ")} — giảng kỹ chỗ đó, cho ví dụ thêm.`
    : "Chưa có dữ liệu điểm yếu của học viên.";
  const hist = recent.slice(-10).map((m) => `${m.role === "user" ? "Học viên" : "AI"}: ${m.content}`).join("\n");
  return [
    "Bạn là gia sư N1, trả lời tiếng Việt, ngắn gọn. Chỉ trả lời trong phạm vi bài học dưới đây; ngoài phạm vi thì từ chối khéo và gợi ý quay lại bài.",
    `Bài: ${lesson.title} (mục ${lesson.section}). Nội dung bài giảng:\n${lesson.lesson_vi}`,
    weak,
    hist ? `Hội thoại gần đây:\n${hist}` : "Chưa có hội thoại.",
  ].join("\n\n");
}
