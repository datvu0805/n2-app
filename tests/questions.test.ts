import { describe, it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";
describe("validateQuestion", () => {
  it("rejects choices != 4", () => {
    expect(() => validateQuestion({ id:"t1", level:"N1", section:"vocab", qtype:"choice", stem:"…", choices:["a","b"], answer:0, explanation_vi:"…", tags:[] })).toThrow();
  });
  it("accepts a valid N1 vocab question", () => {
    const q = validateQuestion({ id:"v1", level:"N1", section:"vocab", qtype:"choice", stem:"「改善」の読み方は？", choices:["かいぜん","かいせん","がいぜん","かんぜん"], answer:0, explanation_vi:"改善 = かいぜん (cải thiện)", tags:["kanji-reading"] });
    expect(q.answer).toBe(0);
  });
  it("accepts reading question with passage + mondai", () => {
    const q = validateQuestion({ id:"r1", level:"N1", section:"reading", qtype:"choice", mondai:"短文", passage:"駅前の新しい図書館は、土曜日も開いている。", stem:"図書館はいつ開いているか。", choices:["土曜のみ","毎日","土曜も","日曜のみ"], answer:2, explanation_vi:"「土曜日も開いている」", tags:["reading"] });
    expect(q.section).toBe("reading");
  });
  it("rejects reading question without passage", () => {
    expect(() => validateQuestion({ id:"r2", level:"N1", section:"reading", qtype:"choice", stem:"…", choices:["a","b","c","d"], answer:0, explanation_vi:"…", tags:[] })).toThrow();
  });
  it("accepts listening with transcript, audio_url optional", () => {
    const q = validateQuestion({ id:"l1", level:"N1", section:"listening", qtype:"choice", mondai:"課題理解", transcript:"…", stem:"…", choices:["a","b","c","d"], answer:1, explanation_vi:"…", tags:[] });
    expect(q.section).toBe("listening");
  });
  it("rejects listening without transcript", () => {
    expect(() => validateQuestion({ id:"l2", level:"N1", section:"listening", qtype:"choice", stem:"…", choices:["a","b","c","d"], answer:0, explanation_vi:"…", tags:[] })).toThrow();
  });
  it("accepts order question with permutation answer", () => {
    const q = validateQuestion({ id:"o1", level:"N1", section:"grammar", qtype:"order", mondai:"組み立て",
      stem:"★に入るのは？\nわたしは ＿＿ ＿＿ ＿＿ ＿＿。",
      choices: ["映画を", "友だちと", "見に", "行きます"], order: [1, 0, 2, 3],
      answer: 0, explanation_vi:"わたしは友だちと映画を見に行きます。", tags:["narabe"] });
    expect(q.order).toEqual([1, 0, 2, 3]);
  });
  it("rejects order without/invalid permutation", () => {
    const base = { id:"o2", level:"N1", section:"grammar", qtype:"order", stem:"…", choices:["a","b","c","d"], answer:0, explanation_vi:"…", tags:[] };
    expect(() => validateQuestion(base)).toThrow(); // thiếu order
    expect(() => validateQuestion({ ...base, order: [0, 1, 2, 2] })).toThrow(); // trùng
    expect(() => validateQuestion({ ...base, order: [0, 1, 2, 4] })).toThrow(); // ngoài 0-3
    expect(() => validateQuestion({ ...base, order: [0, 1, 2, 3], choices: ["a","a","c","d"] })).toThrow(); // choices trùng
  });
});
