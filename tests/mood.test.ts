import { it, expect } from "vitest";
import { detectMood, detectAgeRole, prosodyFor, resolveVoice } from "../lib/mood";

it("câu hỏi lên giọng (pitch cao, nhấn rõ)", () => {
  expect(detectMood("明日の会議、何時から？")).toBe("question");
  const p = prosodyFor("question");
  expect(p.pitch).toBeGreaterThan(0);
  expect(p.intonation).toBeGreaterThan(1);
});

it("câu vui/cảm thán nhanh và cao hơn câu buồn", () => {
  expect(detectMood("合格できて嬉しいです")).toBe("happy");
  const happy = prosodyFor("happy");
  const sad = prosodyFor("sad");
  expect(happy.speed).toBeGreaterThan(sad.speed);
  expect(happy.pitch).toBeGreaterThan(sad.pitch);
});

it("câu xin lỗi/buồn chậm và trầm", () => {
  expect(detectMood("すみません、遅れてしまって…")).toBe("apologetic");
  expect(detectMood("残念ですが、不合格でした")).toBe("sad");
  expect(prosodyFor("sad").speed).toBeLessThan(1);
  expect(prosodyFor("sad").pitch).toBeLessThan(0);
});

it("câu giận nhấn mạnh (intonation cao nhất)", () => {
  expect(detectMood("いい加減にしなさい！")).toBe("angry");
  expect(prosodyFor("angry").intonation).toBeGreaterThanOrEqual(1.3);
});

it("tuổi: trẻ con cao giọng, người già chậm trầm", () => {
  expect(detectAgeRole("おじいさん、昔の話をして？", "")).toBe("senior");
  expect(detectAgeRole("ぼく、がっこうにいく！", "")).toBe("child");
  const child = resolveVoice("男", "ぼく、がっこうにいく！", "");
  const senior = resolveVoice("男", "昔はなあ…", "おじいさんが話しています");
  expect(child.pitch).toBeGreaterThan(senior.pitch);
  expect(senior.speed).toBeLessThan(child.speed);
});

it("ưu tiên mood/age ghi sẵn trong turn (cách 2)", () => {
  const v = resolveVoice("女", "こんにちは", "", { mood: "sad", age: "senior" });
  expect(v.mood).toBe("sad");
  expect(v.age).toBe("senior");
  expect(v.speed).toBeLessThan(1);
});
