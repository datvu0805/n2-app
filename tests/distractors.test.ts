import { it, expect } from "vitest";
import { kanaDistance, nearestReadings, homophones, blankWord } from "../lib/distractors";

it("kanaDistance: đo số kana khác nhau", () => {
  expect(kanaDistance("おばさん", "おばさん")).toBe(0);
  expect(kanaDistance("おばさん", "おばあさん")).toBe(1);
  expect(kanaDistance("ざんぎょう", "ざんごう")).toBe(2); // ぎ→ご + mất ょ
  expect(kanaDistance("あい", "あお")).toBe(1);
});

it("nearestReadings: ưu tiên gần âm (distance 1-2), bỏ chính nó", () => {
  const pool = ["ざんぎょう", "ざんごう", "さんぎょう", "たべもの", "ざんぎょう"];
  expect(nearestReadings("ざんぎょう", pool, 2)).toEqual(["さんぎょう", "ざんごう"]);
});

it("homophones: gom chữ Hán cùng cách đọc", () => {
  const words = [
    { keb: "交渉", reading: "こうしょう" },
    { keb: "公傷", reading: "こうしょう" },
    { keb: "残業", reading: "ざんぎょう" },
  ];
  expect(homophones("こうしょう", words)).toEqual(["交渉", "公傷"]);
  expect(homophones("ざんぎょう", words)).toEqual(["残業"]);
});

it("blankWord: khoét đúng từ trong câu, giữ lại 1 chỗ trống", () => {
  expect(blankWord("明日は会議があります", "会議")).toBe("明日は＿＿があります");
  expect(blankWord("彼は学生だ", "先生")).toBeNull(); // không có trong câu
  expect(blankWord("会議の会議で会議する", "会議")).toBeNull(); // xuất hiện 2+ lần thì bỏ
});
