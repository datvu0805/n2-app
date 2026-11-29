import { it, expect } from "vitest";
import { normalizeStem, stemHash } from "../lib/dedup";

it("normalizeStem xoá khoảng trắng thừa, giữ nguyên kana/kanji", () => {
  expect(normalizeStem("  彼の  意見は  正しい  ")).toBe("彼の意見は正しい");
  expect(normalizeStem("彼の　意見は　正しい")).toBe("彼の意見は正しい");
});

it("normalizeStem lower-case chữ latin nhưng không đổi kana", () => {
  expect(normalizeStem("  TASUKETE  助けて ")).toBe("tasukete助けて");
  expect(normalizeStem("カタカナ")).toBe("カタカナ");
});

it("stemHash ổn định với input tương đương, khác nhau khi khác ý", () => {
  const a = stemHash("彼の意見は正しい");
  expect(stemHash("  彼の意見は正しい ")).toBe(a);
  expect(stemHash("彼の  意見は正しい")).toBe(a);
  expect(stemHash("彼女の意見は正しい")).not.toBe(a);
});
