import { it, expect } from "vitest";
import { awardXP } from "../lib/xp";
it("xp splits by section and rewards streak", () => {
  const a = awardXP("vocab", true, 0);
  const b = awardXP("vocab", true, 5);
  expect(b).toBeGreaterThan(a);
  expect(awardXP("vocab", false, 5)).toBe(0);
});
