export function awardXP(_section: "vocab" | "grammar", correct: boolean, streak: number): number {
  if (!correct) return 0;
  return 10 + Math.min(streak, 5) * 2;
}
