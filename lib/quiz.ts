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
// Bốc thăm có trọng số lặp lại (Efraimidis–Spirakis):
// câu đã gặp (seen) có trọng số p (mặc định 0.05 ≈ 5%), câu mới trọng số 1.
// p = 0 → loại cứng câu đã gặp (hành vi cũ); p = 1 → bốc đều như nhau.
export function sampleWithRepeat<T>(
  items: T[],
  n: number,
  isSeen: (x: T) => boolean = () => false,
  p = 0.05,
): T[] {
  const w = Math.min(Math.max(p, 0), 1);
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (n >= shuffled.length) return shuffled;
  return shuffled
    .map((x) => ({ x, k: isSeen(x) ? (w === 0 ? 0 : Math.pow(Math.random(), 1 / w)) : Math.random() }))
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map((e) => e.x);
}

// Câu khó = tag chứa "hard" (diff:hard của script auto, sokuji-hard/dialogue-hard
// viết tay). Còn lại là câu vừa. Không có tag "dễ" riêng — bank N1 mặc định đã khó.
export function isHard(q: { tags?: string[] }): boolean {
  return (q.tags || []).some((t) => /hard/i.test(t));
}

// Trộn khó/vừa theo tỉ lệ hardRatio rồi RẢI ĐỀU câu khó khắp đề
// (thay vì dồn 1 cụm): vị trí câu khó cách đều nhau, câu vừa lấp chỗ trống.
// 1 bên thiếu → bên kia bù, giữ đúng tổng n.
export function mixDifficulty<T>(
  items: T[],
  n: number,
  hardRatio = 0.3,
  isSeen: (x: T) => boolean = () => false,
  p = 0.05,
): T[] {
  const r = Math.min(Math.max(hardRatio, 0), 1);
  const hard = items.filter(isHard);
  const mid = items.filter((x) => !isHard(x));
  let nh = Math.min(hard.length, Math.round(n * r));
  const nm = Math.min(mid.length, n - nh);
  nh = Math.min(hard.length, n - nm); // bù khi câu vừa thiếu
  const hs = sampleWithRepeat(hard, nh, isSeen, p);
  const ms = sampleWithRepeat(mid, nm, isSeen, p);
  const total = hs.length + ms.length;
  if (hs.length === 0 || ms.length === 0) return [...ms, ...hs];
  const out: (T | null)[] = new Array(total).fill(null);
  hs.forEach((q, k) => {
    out[Math.min(total - 1, Math.floor(((k + 0.5) * total) / hs.length))] = q;
  });
  let mi = 0;
  for (let i = 0; i < total; i++) if (out[i] === null) out[i] = ms[mi++];
  return out.filter((x): x is T => x !== null);
}

export function pickQuiz(questions: Question[], section: string | "all", n = 10, seen?: Set<string>, p = 0.05, hardRatio = 0.3): Question[] {
  const pool = section === "all" ? questions : questions.filter((q) => q.section === section);
  return mixDifficulty(pool, n, hardRatio, (q) => !!seen?.has(q.id), p);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Luyện "tất cả": chia đều 4 kỹ năng thay vì rút ngẫu nhiên thuần
// (bank từ vựng quá lớn khiến đọc/nghe gần như không bao giờ ra).
// Thiếu ở kỹ năng nào thì bù từ kỹ năng khác, giữ đúng tổng n.
export function pickMixed(questions: Question[], n = 10, seen?: Set<string>, p = 0.05, hardRatio = 0.3): Question[] {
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
  const isSeen = (q: Question) => !!seen?.has(q.id);
  const out: Question[] = [];
  let deficit = 0;
  order.forEach((s, i) => {
    const take = Math.min(groups.get(s)!.length, quota[i]);
    out.push(...mixDifficulty(groups.get(s)!, take, hardRatio, isSeen, p));
    deficit += quota[i] - take;
  });
  if (deficit > 0) {
    const used = new Set(out.map((q) => q.id));
    out.push(...shuffle(shuffled.flat().filter((q) => !used.has(q.id))).slice(0, deficit));
  }
  return out;
}
