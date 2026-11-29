export type QuestionSection = "vocab" | "grammar";
export type QuestionType = "choice" | "order";
export interface Question {
  id: string;
  level: "N2";
  section: QuestionSection;
  qtype: QuestionType;
  stem: string;
  choices: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explanation_vi: string;
  tags: string[];
}

export function validateQuestion(q: unknown): Question {
  const o = q as Record<string, unknown>;
  if (!o || typeof o !== "object") throw new Error("not an object");
  if (o.level !== "N2") throw new Error("level must be N2");
  if (o.section !== "vocab" && o.section !== "grammar") throw new Error("bad section");
  if (o.qtype !== "choice" && o.qtype !== "order") throw new Error("bad qtype");
  if (typeof o.stem !== "string" || !o.stem) throw new Error("bad stem");
  if (!Array.isArray(o.choices) || o.choices.length !== 4) throw new Error("choices must have 4");
  if (o.answer !== 0 && o.answer !== 1 && o.answer !== 2 && o.answer !== 3) throw new Error("answer 0-3");
  if (typeof o.explanation_vi !== "string" || !o.explanation_vi) throw new Error("missing explanation_vi");
  if (!Array.isArray(o.tags)) throw new Error("tags must be array");
  return o as unknown as Question;
}
