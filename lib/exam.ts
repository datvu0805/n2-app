import type { Question } from "./questions.js";
import { mixDifficulty } from "./quiz.ts";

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

// Khung đề N1 chuẩn (chủ dự án chốt 2026-12-06, theo cấu trúc đề thật):
// - Từ vựng–Hán tự 25: 漢字読み 6, 文脈規定 7, 言い換え 6, 用法 6
// - Ngữ pháp 20: 文法1 10, 組み立て 5, 文章の文法 5
// - Đọc hiểu 25: 短文 4, 中文 8, 長文 4, 統合理解 3, 主張 4, 情報検索 2
// - Nghe 34: 課題理解 5, ポイント理解 6, 概要理解 5, 即時応答 14, 統合理解 4
// S1 (ngôn ngữ + đọc) 110' = 6600s, S2 (nghe) 60' = 3600s. Tổng 104 câu/170'.
export const N1_EXAM: ExamConfig = {
  totalQuestions: 104,
  durationSec: 10200,
  passTotal: 100,
  passPart: 19,
  scaleMax: 60,
};

export const N1_VOCAB: Record<string, number> = {
  "漢字読み": 6, "文脈規定": 7, "言い換え": 6, "用法": 6,
};
export const N1_GRAMMAR: Record<string, number> = {
  "文法1": 10, "組み立て": 5, "文章の文法": 5,
};
export const N1_READING: Record<string, number> = {
  "短文": 4, "中文": 8, "長文": 4, "統合理解": 3, "主張": 4, "情報検索": 2,
};
export const N1_LISTENING: Record<string, number> = {
  "課題理解": 5, "ポイント理解": 6, "概要理解": 5, "即時応答": 14, "統合理解": 4,
};

export const N1_FULL: FullQuota = {
  vocab: 25,
  grammar: 20,
  reading: 25,
  listening: 34,
  s1Sec: 6600,
  s2Sec: 3600,
};

// Mondai chuẩn N1 (dùng chung cho phòng thi + quiz "sát đề").
// Câu ngoài danh sách này (vd 表記 di sản N2, 聞き取り generic) vẫn nằm
// trong bank để luyện thêm nhưng không lọt vào đề/chế độ sát đề.
export const N1_MONDAI: Record<string, Set<string>> = {
  vocab: new Set(Object.keys(N1_VOCAB)),
  grammar: new Set(Object.keys(N1_GRAMMAR)),
  reading: new Set(Object.keys(N1_READING)),
  listening: new Set(Object.keys(N1_LISTENING)),
};

export function isN1Mondai(section: string, mondai?: string | null): boolean {
  const allow = N1_MONDAI[section];
  return !!allow && typeof mondai === "string" && allow.has(mondai);
}

function shuffleInPlace<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildN1Paper(all: Question[], seen?: Set<string>, repeatP = 0.05, hardRatio = 0.3): FullPaper {
  // Câu đã gặp: chỉ quay lại với xác suất repeatP (mặc định 5%) thay vì loại cứng.
  // Mỗi mondai trộn khó/vừa theo hardRatio (mặc định 30% khó) + rải đều câu khó.
  const isSeen = (q: Question) => !!seen?.has(q.id);
  const byMondai = (section: string, mondai: string) =>
    shuffleInPlace(all.filter((q) => q.section === section && q.mondai === mondai));
  const take = (section: string, quota: Record<string, number>) =>
    Object.entries(quota).flatMap(([m, k]) => mixDifficulty(byMondai(section, m), k, hardRatio, isSeen, repeatP));
  const v = take("vocab", N1_VOCAB);
  const g = take("grammar", N1_GRAMMAR);
  const r = take("reading", N1_READING);
  const l = take("listening", N1_LISTENING);
  const s1 = [...v, ...g, ...r];
  const s2 = [...l];
  const ids = new Set([...s1, ...s2].map((q) => q.id));
  const inPaper = (qs: Question[]) => qs.filter((q) => ids.has(q.id)).map((q) => q.id);
  const coverage = (section: string, quota: Record<string, number>, have: Question[]) => ({
    need: Object.values(quota).reduce((a, b) => a + b, 0),
    have: have.length,
  });
  return {
    sections: [
      { key: "s1", durationSec: N1_FULL.s1Sec, questions: s1 },
      { key: "s2", durationSec: N1_FULL.s2Sec, questions: s2 },
    ],
    parts: [
      { part: "lang", questionIds: [...inPaper(v), ...inPaper(g)] },
      { part: "reading", questionIds: inPaper(r) },
      { part: "listening", questionIds: inPaper(l) },
    ],
    coverage: {
      vocab: coverage("vocab", N1_VOCAB, v),
      grammar: coverage("grammar", N1_GRAMMAR, g),
      reading: coverage("reading", N1_READING, r),
      listening: coverage("listening", N1_LISTENING, l),
    },
  };
}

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

export function buildFullPaper(
  all: Question[], quota: FullQuota = N2_FULL,
  seen?: Set<string>, repeatP = 0.05, hardRatio = 0.3,
): FullPaper {
  // N2: trộn mềm từng khối (lặp 5%, khó/vừa rải đều) rồi cắt quota — giữ nguyên
  // cấu trúc khối nên test cũ (đếm theo khối) vẫn đúng.
  const isSeen = (q: Question) => !!seen?.has(q.id);
  const prep = (qs: Question[]) => mixDifficulty(qs, qs.length, hardRatio, isSeen, repeatP);
  const pool = {
    vocab: prep(all.filter((q) => q.section === "vocab")),
    grammar: prep(all.filter((q) => q.section === "grammar")),
    reading: prep(all.filter((q) => partOfQuestion(q) === "reading")),
    listening: prep(all.filter((q) => partOfQuestion(q) === "listening")),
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
