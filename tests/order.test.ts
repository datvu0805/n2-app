import { it, expect } from "vitest";
import { splitBunsetsu } from "../lib/order";

const T = (surface: string, pos: string) => ({ surface, pos });

it("gộp trợ từ/đuôi vào từ nội dung trước nó", () => {
  expect(splitBunsetsu([
    T("わたし", "名詞"), T("は", "助詞"), T("友だち", "名詞"), T("と", "助詞"),
    T("映画", "名詞"), T("を", "助詞"), T("見る", "動詞"), T("。", "記号"),
  ])).toEqual(["わたしは", "友だちと", "映画を", "見る。"]);
});

it("động từ chia đuôi tách cụm mới (câu 5 cụm → bỏ, không gộp bừa)", () => {
  expect(splitBunsetsu([
    T("わたし", "名詞"), T("は", "助詞"), T("友だち", "名詞"), T("と", "助詞"),
    T("映画", "名詞"), T("を", "助詞"), T("見", "動詞"), T("に", "助詞"),
    T("行き", "動詞"), T("ます", "助動詞"), T("。", "記号"),
  ])).toBeNull();
});

it("ít hơn 4 cụm → null (bỏ câu, không gộp bừa)", () => {
  expect(splitBunsetsu([
    T("明日", "名詞"), T("会議", "名詞"), T("だ", "助動詞"),
  ])).toBeNull();
});

it("câu quá ngắn hoặc không tách được → null", () => {
  expect(splitBunsetsu([T("うん", "感動詞"), T("。", "記号")])).toBeNull();
  expect(splitBunsetsu([])).toBeNull();
});
