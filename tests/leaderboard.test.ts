import { describe, it, expect } from "vitest";
import { normalizeNickname, validateNickname, validatePassword, hashPassword, verifyPassword, rankEntries, escapeHtml } from "../lib/leaderboard.js";
describe("leaderboard", () => {
  it("nickname '  Hùng ' normalizes to 'hùng'", () => {
    expect(normalizeNickname("  Hùng ")).toBe("hùng");
  });
  it("rejects empty nickname and short password", () => {
    expect(validateNickname("   ").ok).toBe(false);
    expect(validatePassword("123").ok).toBe(false);
    expect(validatePassword("4821ab").ok).toBe(true);
  });
  it("hashes password with scrypt and verifies", async () => {
    const h = await hashPassword("bi-mat-1");
    expect(await verifyPassword("bi-mat-1", h)).toBe(true);
    expect(await verifyPassword("sai-pass", h)).toBe(false);
  });
  it("ranks higher score first, faster time breaks ties", () => {
    const rows = [
      { user: "minh", score: 17, total: 20, duration_sec: 250, created_at: "2026-11-29T10:00:02Z" },
      { user: "lan", score: 17, total: 20, duration_sec: 222, created_at: "2026-11-29T10:00:01Z" },
      { user: "hung", score: 19, total: 20, duration_sec: 300, created_at: "2026-11-29T10:00:03Z" },
    ];
    expect(rankEntries(rows).map((r) => r.user)).toEqual(["hung", "lan", "minh"]);
  });
  it("escapes html in nicknames", () => {
    expect(escapeHtml('<img src=x onerror=1>')).not.toContain("<img");
  });
});
