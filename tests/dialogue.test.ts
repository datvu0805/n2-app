import { it, expect } from "vitest";
import { parseDialogue } from "../lib/dialogue";

it("tách lượt 男/女 kèm lời dẫn", () => {
  const turns = parseDialogue("男の人と女の人が話しています。男「明日の会議の資料、もうコピーした？」女「うん、30部コピーしたよ。」");
  expect(turns).toEqual([
    { speaker: "", text: "男の人と女の人が話しています。" },
    { speaker: "男", text: "明日の会議の資料、もうコピーした？" },
    { speaker: "女", text: "うん、30部コピーしたよ。" },
  ]);
});

it("câu đơn không marker là 1 lượt dẫn chuyện", () => {
  expect(parseDialogue("すみません、駅までの行き方を教えていただけませんか。")).toEqual([
    { speaker: "", text: "すみません、駅までの行き方を教えていただけませんか。" },
  ]);
});

it("bỏ khoảng trắng thừa, hỗ trợ ngoặc 『』", () => {
  const turns = parseDialogue("  男『行く？』   女『うん。』 ");
  expect(turns).toEqual([
    { speaker: "男", text: "行く？" },
    { speaker: "女", text: "うん。" },
  ]);
});

it("transcript rỗng cho mảng rỗng", () => {
  expect(parseDialogue("   ")).toEqual([]);
});
