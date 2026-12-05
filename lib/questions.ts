export type QuestionSection = "vocab" | "grammar" | "reading" | "listening";
export type QuestionType = "choice" | "order";
export interface Question {
  id: string;
  level: "N1" | "N2";
  section: QuestionSection;
  qtype: QuestionType;
  stem: string;
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  /** sắp xếp (qtype=order): thứ tự đúng = index trong choices */
  order?: [number, number, number, number];
  explanation_vi: string;
  tags: string[];
  /** đọc hiểu: đoạn văn (bắt buộc khi section=reading) */
  passage?: string;
  /** mã dạng bài (vd 短文, 課題理解) */
  mondai?: string;
  /** nghe: URL audio (có mới phát được; vắng = chưa có audio) */
  audio_url?: string | null;
  /** nghe: bản ghi lời (bắt buộc khi section=listening) */
  transcript?: string;
}

export function validateQuestion(q: unknown): Question {
  const o = q as Record<string, unknown>;
  if (!o || typeof o !== "object") throw new Error("not an object");
  if (o.level !== "N1" && o.level !== "N2") throw new Error("level must be N1/N2");
  if (o.section !== "vocab" && o.section !== "grammar" && o.section !== "reading" && o.section !== "listening") throw new Error("bad section");
  if (o.qtype !== "choice" && o.qtype !== "order") throw new Error("bad qtype");
  if (typeof o.stem !== "string" || !o.stem) throw new Error("bad stem");
  if (!Array.isArray(o.choices) || o.choices.length !== 4) throw new Error("choices must have 4");
  if (o.answer !== 0 && o.answer !== 1 && o.answer !== 2 && o.answer !== 3) throw new Error("answer 0-3");
  if (o.qtype === "order") {
    if (!Array.isArray(o.order) || o.order.length !== 4) throw new Error("order needs 4 indices");
    if (!o.order.every((x) => x === 0 || x === 1 || x === 2 || x === 3)) throw new Error("order 0-3");
    if (new Set(o.order).size !== 4) throw new Error("order must be permutation");
    if (new Set(o.choices.map((c) => String(c).trim())).size < 4) throw new Error("order choices distinct");
  }
  if (typeof o.explanation_vi !== "string" || !o.explanation_vi) throw new Error("missing explanation_vi");
  if (!Array.isArray(o.tags)) throw new Error("tags must be array");
  if (o.section === "reading" && (typeof o.passage !== "string" || !o.passage.trim())) throw new Error("reading needs passage");
  if (o.section === "listening" && (typeof o.transcript !== "string" || !o.transcript.trim())) throw new Error("listening needs transcript");
  if (o.audio_url != null && o.audio_url !== "" && typeof o.audio_url !== "string") throw new Error("bad audio_url");
  if (o.mondai != null && typeof o.mondai !== "string") throw new Error("bad mondai");
  if (o.passage != null && typeof o.passage !== "string") throw new Error("bad passage");
  if (o.transcript != null && typeof o.transcript !== "string") throw new Error("bad transcript");
  return o as unknown as Question;
}
