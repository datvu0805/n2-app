import { it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { saveAudioFile } from "../lib/storage";
import { synthesizeListening, synthesizeDialogue, synthesizeAuto, audioCacheKey } from "../lib/audio";

afterEach(() => {
  for (const f of fs.readdirSync(path.join("data", "audio"))) {
    if (f.startsWith("aud-")) { try { fs.unlinkSync(path.join("data", "audio", f)); } catch { /* bỏ qua */ } }
  }
});

const fakeMp3 = () => Buffer.from("ID3" + "fake-mp3-bytes");

it("synthesizeListening cache hit: file có sẵn thì không gọi VOICEVOX", async () => {
  const first = await synthesizeListening("明日は会議があります", {
    synthTurn: async () => Buffer.from("WAV"),
    concatMp3: async () => fakeMp3(),
  });
  expect(first.startsWith("/audio/aud-")).toBe(true);
  const spy = vi.fn(async () => { throw new Error("must not call"); });
  const second = await synthesizeListening("明日は会議があります", {
    synthTurn: spy as never,
    concatMp3: spy as never,
  });
  expect(second).toBe(first);
});

it("synthesizeListening từ chối transcript rỗng", async () => {
  await expect(synthesizeListening("   ", {
    synthTurn: async () => Buffer.from("WAV"),
    concatMp3: async () => fakeMp3(),
  })).rejects.toThrow();
});

it("synthesizeDialogue mỗi người một giọng, ghép 1 file mp3 hợp lệ", async () => {
  const seenSpeakers: number[] = [];
  const segs: Buffer[][] = [];
  const url = await synthesizeDialogue(
    [
      { speaker: "A", text: "明日の会議、何時から？" },
      { speaker: "B", text: "十時からです。" },
    ],
    {
      speakerMap: { A: 1, B: 3 },
      synthTurn: async (text: string, speakerId: number) => {
        seenSpeakers.push(speakerId);
        return Buffer.from(`WAV:${speakerId}:${text}`);
      },
      concatMp3: async (wavs: Buffer[]) => { segs.push(wavs); return fakeMp3(); },
    },
  );
  expect(seenSpeakers).toEqual([1, 3]);
  expect(segs).toHaveLength(1);
  expect(segs[0]).toHaveLength(2);
  expect(url.startsWith("/audio/aud-")).toBe(true);
  const bytes = fs.readFileSync(path.join("data", "audio", url.slice("/audio/".length)));
  expect(bytes.length).toBeGreaterThan(0);
  expect(bytes.subarray(0, 3).toString()).toBe("ID3");
});

it("synthesizeDialogue speaker lạ dùng giọng mặc định, vẫn 2 segment", async () => {
  const seenSpeakers: number[] = [];
  await synthesizeDialogue(
    [{ speaker: "A", text: "こんにちは" }, { speaker: "???", text: "おはよう" }],
    {
      speakerMap: { A: 1, B: 3 },
      synthTurn: async (_t: string, id: number) => { seenSpeakers.push(id); return Buffer.from("WAV"); },
      concatMp3: async () => fakeMp3(),
    },
  );
  expect(seenSpeakers).toEqual([1, 1]);
});

it("synthesizeAuto: transcript hội thoại tách 2 giọng nam/nữ", async () => {
  const seen: number[] = [];
  const url = await synthesizeAuto("男「行く？」女「うん。」", {
    synthTurn: async (_t: string, id: number) => { seen.push(id); return Buffer.from("WAV"); },
    concatMp3: async () => fakeMp3(),
    speakerMap: { "男": 13, "女": 3, "": 8 },
  });
  expect(seen).toEqual([13, 3]);
  expect(url.startsWith("/audio/aud-")).toBe(true);
});

it("synthesizeAuto: câu đơn giữ 1 giọng", async () => {
  const seen: number[] = [];
  await synthesizeAuto("駅までの行き方を教えてください。", {
    synthTurn: async (_t: string, id: number) => { seen.push(id); return Buffer.from("WAV"); },
    concatMp3: async () => fakeMp3(),
  });
  expect(seen).toHaveLength(1);
});

it("VOICEVOX treo thì timeout và báo audio unavailable", async () => {
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: { signal?: AbortSignal }) =>
    new Promise<never>((_res, rej) => {
      if (init?.signal?.aborted) { rej(new Error("aborted")); return; }
      init?.signal?.addEventListener("abort", () => rej(new Error("aborted")));
    }),
  ));
  const t0 = Date.now();
  await expect(synthesizeListening("câu timeout " + Date.now(), { timeoutMs: 150 })).rejects.toThrow("audio unavailable");
  expect(Date.now() - t0).toBeLessThan(9000);
  vi.unstubAllGlobals();
});

it("cache rỗng (0 byte) thì build lại chứ không trả file hỏng", async () => {
  const text = "câu kiểm tra cache rỗng";
  const name = audioCacheKey({ t: text, s: 0.97 });
  await saveAudioFile(`${name}.mp3`, Buffer.alloc(0));
  try {
    const spy = vi.fn(async () => fakeMp3());
    const url = await synthesizeListening(text, {
      synthTurn: spy as never,
      concatMp3: async () => fakeMp3(),
    });
    expect(spy).toHaveBeenCalled();
    expect(url).toBe(`/audio/${name}.mp3`);
    expect(fs.statSync(path.join("data", "audio", `${name}.mp3`)).size).toBeGreaterThan(0);
  } finally {
    try { fs.unlinkSync(path.join("data", "audio", `${name}.mp3`)); } catch { /* bỏ qua */ }
  }
});
it("VOICEVOX lỗi thì báo audio unavailable (để route trả 503)", async () => {
  await saveAudioFile("aud-probe.mp3", fakeMp3());
  try {
    await expect(synthesizeListening("câu chưa từng cache " + Date.now(), {
      synthTurn: async () => { throw new Error("voicevox down"); },
      concatMp3: async () => fakeMp3(),
    })).rejects.toThrow("audio unavailable");
  } finally {
    try { fs.unlinkSync(path.join("data", "audio", "aud-probe.mp3")); } catch { /* bỏ qua */ }
  }
});
