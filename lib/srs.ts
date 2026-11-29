const INTERVALS = [1, 3, 7, 14, 30];
export function nextReview(card: { level: number; correct: boolean }): { level: number; dueInDays: number } {
  if (!card.correct) return { level: 0, dueInDays: INTERVALS[0] };
  const dueInDays = INTERVALS[Math.min(card.level, INTERVALS.length - 1)];
  const level = Math.min(card.level + 1, INTERVALS.length - 1);
  return { level, dueInDays };
}
