import { it, expect } from "vitest";
import { synthesizeDialogue } from "../lib/audio";

const fakeMp3 = () => Buffer.from("ID3" + "fake-mp3-bytes");

it("mỗi lượt có prosody riêng theo ngữ cảnh (hỏi cao hơn buồn)", async () => {
  const calls: { text: string; id: number; speed: number; prosody: { pitch: number; intonation: number } }[] = [];
  await synthesizeDialogue(
    [
      { speaker: "男", text: "明日の会議、何時から？" },
      { speaker: "女", text: "残念ですが、中止になりました" },
    ],
    {
      synthTurn: (async (text: string, id: number, speed: number, prosody: { pitch: number; intonation: number }) => {
        calls.push({ text, id, speed, prosody });
        return Buffer.from("WAV");
      }) as never,
      concatMp3: async () => fakeMp3(),
    },
  );
  expect(calls).toHaveLength(2);
  expect(calls[0].prosody.pitch).toBeGreaterThan(calls[1].prosody.pitch);
  expect(calls[0].id).not.toBe(calls[1].id);
});

it("turn ghi sẵn mood/age được tôn trọng (cách 2)", async () => {
  const calls: { speed: number; prosody: { pitch: number } }[] = [];
  await synthesizeDialogue(
    [{ speaker: "男", text: "こんにちは", mood: "sad", age: "senior" } as never],
    {
      synthTurn: (async (_t: string, _id: number, speed: number, prosody: { pitch: number }) => {
        calls.push({ speed, prosody });
        return Buffer.from("WAV");
      }) as never,
      concatMp3: async () => fakeMp3(),
    },
  );
  expect(calls).toHaveLength(1);
  expect(calls[0].speed).toBeLessThan(0.97);
  expect(calls[0].prosody.pitch).toBeLessThan(0);
});
