import type { Question } from "./questions.js";
export function gradeQuiz(answers: (number | null)[], questions: Pick<Question, "answer">[]): { score: number; perQuestion: boolean[] } {
  const perQuestion = questions.map((q, i) => answers[i] === q.answer);
  return { score: perQuestion.filter(Boolean).length, perQuestion };
}
export function pickQuiz(questions: Question[], section: string | "all", n = 10): Question[] {
  const pool = section === "all" ? questions : questions.filter((q) => q.section === section);
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr.slice(0, n);
}
