import type { Question } from "./questions.js";

// Khung phòng thi bám JLPT N2 thật (docs/research/n2-exam-structure.md §1):
// 3 đầu điểm × 60 = 180, đỗ khi tổng ≥ 90 và không đầu nào dưới 19 (điểm liệt).
// Seed hiện tại mới có vocab/grammar nên reading/listening là part trống:
// điểm các part trống = null, complete = false, UI phải ghi rõ "tham khảo".

export type ExamPart = "lang" | "reading" | "listening";

export interface ExamConfig {
  totalQuestions: number;
  durationSec: number;
  passTotal: number;
  passPart: number;
  scaleMax: number;
}

export const N2_EXAM: ExamConfig = {
  totalQuestions: 30,
  durationSec: 1800,
  passTotal: 90,
  passPart: 19,
  scaleMax: 60,
};

// Cấu trúc đề thật (chủ dự án chốt 2026-11-29, theo đề mẫu các năm):
// P1 75 câu/105' (từ vựng 30 + ngữ pháp 21 + đọc 24), P2 32 câu nghe/50'.
export interface FullQuota {
  vocab: number;
  grammar: number;
  reading: number;
  listening: number;
  s1Sec: number;
  s2Sec: number;
}

export const N2_FULL: FullQuota = {
  vocab: 30,
  grammar: 21,
  reading: 24,
  listening: 32,
  s1Sec: 6300,
  s2Sec: 3000,
};

export interface FullPaper {
  sections: { key: "s1" | "s2"; durationSec: number; questions: Question[] }[];
  parts: ExamPaperPart[];
  coverage: Record<"vocab" | "grammar" | "reading" | "listening", { need: number; have: number }>;
}

export function buildFullPaper(all: Question[], quota: FullQuota = N2_FULL): FullPaper {
  const pool = {
    vocab: all.filter((q) => q.section === "vocab"),
    grammar: all.filter((q) => q.section === "grammar"),
    reading: all.filter((q) => partOfQuestion(q) === "reading"),
    listening: all.filter((q) => partOfQuestion(q) === "listening"),
  } as const;
  const take = (k: keyof typeof pool) => pool[k].slice(0, quota[k]);
  const s1 = [...take("vocab"), ...take("grammar"), ...take("reading")];
  const s2 = [...take("listening")];
  const ids = new Set([...s1, ...s2].map((q) => q.id));
  const inPaper = (qs: Question[]) => qs.filter((q) => ids.has(q.id)).map((q) => q.id);
  const coverage = (k: keyof typeof pool) => ({ need: quota[k], have: Math.min(pool[k].length, quota[k]) });
  return {
    sections: [
      { key: "s1", durationSec: quota.s1Sec, questions: s1 },
      { key: "s2", durationSec: quota.s2Sec, questions: s2 },
    ],
    parts: [
      { part: "lang", questionIds: [...inPaper(pool.vocab), ...inPaper(pool.grammar)] },
      { part: "reading", questionIds: inPaper(pool.reading) },
      { part: "listening", questionIds: inPaper(pool.listening) },
    ],
    coverage: { vocab: coverage("vocab"), grammar: coverage("grammar"), reading: coverage("reading"), listening: coverage("listening") },
  };
}

export interface ExamPaperPart {
  part: ExamPart;
  questionIds: string[];
}

export interface ExamPaper {
  questions: Question[];
  parts: ExamPaperPart[];
  durationSec: number;
}

export function partOfQuestion(q: Pick<Question, "section">): ExamPart {
  if (q.section === "vocab" || q.section === "grammar") return "lang";
  return (q.section as unknown as ExamPart) ?? "lang";
}

export function buildExamPaper(all: Question[], n = N2_EXAM.totalQuestions): ExamPaper {
  const vocab = all.filter((q) => q.section === "vocab");
  const grammar = all.filter((q) => q.section === "grammar");
  const reading = all.filter((q) => partOfQuestion(q) === "reading");
  const listening = all.filter((q) => partOfQuestion(q) === "listening");
  // Tỉ trọng đề thi viết + nghe riêng: ngôn ngữ 60 / đọc 30 / nghe 10.
  // parts nào trống thì scaled = null để UI báo "sắp có / tham khảo".
  const readingN = Math.min(reading.length, Math.round(n * 0.3));
  const listeningN = Math.min(listening.length, Math.round(n * 0.1));
  const ordered = [...vocab, ...grammar].slice(0, n - readingN - listeningN)
    .concat(reading.slice(0, readingN), listening.slice(0, listeningN));
  const ids = new Set(ordered.map((q) => q.id));
  const inPaper = (qs: Question[]) => qs.filter((q) => ids.has(q.id)).map((q) => q.id);
  return {
    questions: ordered,
    parts: [
      { part: "lang", questionIds: inPaper([...vocab, ...grammar]) },
      { part: "reading", questionIds: inPaper(reading) },
      { part: "listening", questionIds: inPaper(listening) },
    ],
    durationSec: N2_EXAM.durationSec,
  };
}

export interface ExamPartScore {
  correct: number;
  total: number;
  scaled: number | null;
}

export interface ExamResult {
  score: number;
  total: number;
  scaledTotal: number;
  parts: Record<ExamPart, ExamPartScore>;
  failedParts: ExamPart[];
  pass: boolean;
  complete: boolean;
}

export function gradeExam(
  answers: (number | null)[],
  paper: ExamPaper,
  cfg: ExamConfig = N2_EXAM,
): ExamResult {
  const byId = new Map(paper.questions.map((q, i) => [q.id, { q, pick: answers[i] ?? null }]));
  const parts = {} as Record<ExamPart, ExamPartScore>;
  for (const p of paper.parts) {
    const rows = p.questionIds.map((id) => byId.get(id)).filter(Boolean) as { q: Question; pick: number | null }[];
    const correct = rows.filter((r) => r.pick === r.q.answer).length;
    parts[p.part] = {
      correct,
      total: rows.length,
      scaled: rows.length === 0 ? null : Math.round((correct / rows.length) * cfg.scaleMax),
    };
  }
  const score = paper.questions.filter((q, i) => (answers[i] ?? null) === q.answer).length;
  const scaledTotal = paper.questions.length === 0 ? 0 : Math.round((score / paper.questions.length) * cfg.scaleMax * 3);
  const available = (Object.keys(parts) as ExamPart[]).filter((k) => parts[k].scaled !== null);
  const failedParts = available.filter((k) => (parts[k].scaled as number) < cfg.passPart);
  return {
    score,
    total: paper.questions.length,
    scaledTotal,
    parts,
    failedParts,
    pass: scaledTotal >= cfg.passTotal && failedParts.length === 0,
    complete: available.length === 3,
  };
}
