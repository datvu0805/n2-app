import type { Question } from "./questions.js";
export function gradeQuiz(answers: (number | null)[], questions: Pick<Question, "answer">[]): { score: number; perQuestion: boolean[] } {
  const perQuestion = questions.map((q, i) => answers[i] === q.answer);
  return { score: perQuestion.filter(Boolean).length, perQuestion };
}

// Sắp xếp: đúng khi dãy index bấm vào khớp permutation đáp án.
export function gradeOrder(pick: number[] | null, q: Pick<Question, "order">): boolean {
  const ans = q.order;
  if (!Array.isArray(pick) || pick.length !== 4 || !Array.isArray(ans) || ans.length !== 4) return false;
  return pick.every((v, i) => v === ans[i]);
}
export function pickQuiz(questions: Question[], section: string | "all", n = 10): Question[] {
  const pool = section === "all" ? questions : questions.filter((q) => q.section === section);
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr.slice(0, n);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Luyện "tất cả": chia đều 4 kỹ năng thay vì rút ngẫu nhiên thuần
// (bank từ vựng quá lớn khiến đọc/nghe gần như không bao giờ ra).
// Thiếu ở kỹ năng nào thì bù từ kỹ năng khác, giữ đúng tổng n.
export function pickMixed(questions: Question[], n = 10): Question[] {
  const order = ["vocab", "grammar", "reading", "listening"] as const;
  const groups = new Map<string, Question[]>();
  for (const s of order) groups.set(s, []);
  for (const q of questions) {
    if (q.section === "vocab" || q.section === "grammar" || q.section === "reading" || q.section === "listening") {
      groups.get(q.section)!.push(q);
    }
  }
  const shuffled = order.map((s) => shuffle(groups.get(s)!));
  const quota = order.map((_, i) => Math.floor(n / 4) + (i < n % 4 ? 1 : 0));
  const out: Question[] = [];
  let deficit = 0;
  shuffled.forEach((g, i) => {
    const take = Math.min(g.length, quota[i]);
    out.push(...g.slice(0, take));
    deficit += quota[i] - take;
  });
  if (deficit > 0) {
    const used = new Set(out.map((q) => q.id));
    out.push(...shuffle(shuffled.flat().filter((q) => !used.has(q.id))).slice(0, deficit));
  }
  return out;
}
