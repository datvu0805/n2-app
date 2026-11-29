// Tạo audio nghe bằng VOICEVOX local: đơn câu 1 giọng + hội thoại đa giọng.
// Mỗi lượt thoại map sang 1 speaker id khác nhau, ghép bằng FFmpeg thành 1 file mp3.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { saveAudioFile, audioFilePath } from "./storage.ts";
import { parseDialogue, type DialogueTurn } from "./dialogue.ts";
import { resolveVoice, pauseAfter, prosodyFor, type Mood, type AgeGroup } from "./mood.ts";
export type { DialogueTurn, Mood, AgeGroup };
export interface ProsodyOpts { pitch: number; intonation: number }

const VOICEVOX_URL = process.env.VOICEVOX_URL ?? "http://voicevox:50021";
const DEFAULT_SPEAKER = Number(process.env.VOICEVOX_SPEAKER ?? 1);
const MALE_SPEAKER = Number(process.env.VOICEVOX_MALE ?? 13); // 青山龍星
const FEMALE_SPEAKER = Number(process.env.VOICEVOX_FEMALE ?? 3); // ずんだもん
const NARRATOR_SPEAKER = Number(process.env.VOICEVOX_NARRATOR ?? 8); // 春日部つむぎ
const DEFAULT_SPEED = 0.97;

export interface AudioDeps {
  synthTurn?: (text: string, speakerId: number, speed: number, prosody?: ProsodyOpts) => Promise<Buffer>;
  concatMp3?: (wavs: Buffer[], gapsMs?: number[]) => Promise<Buffer>;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 8000;

function parseSpeakerMap(): Record<string, number> {
  const raw = process.env.VOICEVOX_SPEAKERS ?? "A=1,B=3";
  const map: Record<string, number> = {};
  for (const part of raw.split(",")) {
    const [k, v] = part.split("=").map((s) => s.trim());
    if (k && Number.isInteger(Number(v))) map[k] = Number(v);
  }
  if (Object.keys(map).length === 0) map.A = DEFAULT_SPEAKER;
  return map;
}

async function voicevoxSynth(
  text: string,
  speakerId: number,
  speed: number,
  prosody: ProsodyOpts = { pitch: 0, intonation: 1.0 },
  timeoutMs: number,
): Promise<Buffer> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const q = await fetch(
      `${VOICEVOX_URL}/audio_query?speaker=${speakerId}&text=${encodeURIComponent(text)}`,
      { method: "POST", signal: ctrl.signal },
    );
    if (!q.ok) throw new Error(`audio_query ${q.status}`);
    const query = (await q.json()) as Record<string, unknown>;
    query.speedScale = speed;
    query.pitchScale = (typeof query.pitchScale === "number" ? query.pitchScale : 0) + prosody.pitch;
    query.intonationScale = prosody.intonation;
    const s = await fetch(`${VOICEVOX_URL}/synthesis?speaker=${speakerId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(query),
      signal: ctrl.signal,
    });
    if (!s.ok) throw new Error(`synthesis ${s.status}`);
    return Buffer.from(await s.arrayBuffer());
  } catch {
    throw new Error("audio unavailable");
  } finally {
    clearTimeout(t);
  }
}

function runTool(cmd: string, args: string[], timeout: number): Promise<void> {
  return new Promise((res, rej) => {
    execFile(cmd, args, { timeout }, (err) => (err ? rej(err) : res()));
  });
}

function probeAudio(wavPath: string): Promise<{ rate: number; channels: number }> {
  const fallback = { rate: 24000, channels: 1 };
  return new Promise((res) => {
    execFile(
      "ffprobe",
      ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate,channels", "-of", "csv=p=0", wavPath],
      { timeout: 15000 },
      (err, stdout) => {
        try {
          if (err) { res(fallback); return; }
          const parts = String(stdout).trim().split(/[,\s]+/).map(Number);
          const rate = parts[0], channels = parts[1];
          res({
            rate: Number.isFinite(rate) && rate > 0 ? rate : fallback.rate,
            channels: Number.isFinite(channels) && channels > 0 ? channels : fallback.channels,
          });
        } catch { res(fallback); }
      },
    );
  });
}

function ffmpegConcat(wavs: Buffer[], gapsMs: number[] = []): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aud-"));
    const cleanup = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* bỏ qua */ } };
    const fail = (e: unknown) => { cleanup(); reject(e instanceof Error ? e : new Error("audio unavailable")); };
    void (async () => {
      try {
        const files = wavs.map((w, i) => {
          const f = path.join(dir, `p${i}.wav`);
          fs.writeFileSync(f, w);
          return f;
        });
        const gaps = gapsMs.slice(0, files.length - 1);
        let ordered = files;
        if (files.length > 1 && gaps.some((g) => g > 0)) {
          try {
            const { rate, channels } = await probeAudio(files[0]);
            ordered = [];
            for (let i = 0; i < files.length; i++) {
              ordered.push(files[i]);
              const g = i < files.length - 1 ? (gaps[i] ?? 0) : 0;
              if (g > 0) {
                const sil = path.join(dir, `s${i}.wav`);
                await runTool("ffmpeg", [
                  "-y", "-f", "lavfi", "-i", `anullsrc=r=${rate}:cl=${channels === 2 ? "stereo" : "mono"}`,
                  "-t", String(Math.min(g, 1500) / 1000),
                  "-ar", String(rate), "-ac", String(channels), sil,
                ], 30000);
                ordered.push(sil);
              }
            }
          } catch { ordered = files; /* không chèn được silence thì ghép khít như cũ */ }
        }
        const listFile = path.join(dir, "list.txt");
        fs.writeFileSync(listFile, ordered.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
        const out = path.join(dir, "out.mp3");
        execFile("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c:a", "libmp3lame", out],
          { timeout: 60000 },
          (err) => {
            if (err) { fail(err); return; }
            try {
              const bytes = fs.readFileSync(out);
              if (!bytes || bytes.length === 0) { fail(new Error("audio unavailable")); return; }
              cleanup();
              resolve(bytes);
            } catch (e) { fail(e); }
          });
      } catch (e) { fail(e); }
    })();
  });
}

export function audioCacheKey(obj: unknown): string {
  return "aud-" + createHash("sha1").update(JSON.stringify(obj), "utf8").digest("hex");
}

function cacheKey(obj: unknown): string {
  return audioCacheKey(obj);
}

async function cachedOrBuild(name: string, build: () => Promise<Buffer>): Promise<string> {
  const urlPath = `/audio/${name}.mp3`;
  try {
    // Cache hit chỉ tính khi file thật sự có nội dung — file 0 byte (ffmpeg chết giữa chừng,
    // copy hỏng) phải build lại chứ không phục vụ im lặng.
    if (fs.statSync(audioFilePath(urlPath)).size > 0) return urlPath;
  } catch { /* chưa có hoặc hỏng → build mới */ }
  let bytes: Buffer;
  try {
    bytes = await build();
  } catch {
    throw new Error("audio unavailable");
  }
  if (!bytes || bytes.length === 0) throw new Error("audio unavailable");
  return saveAudioFile(`${name}.mp3`, bytes);
}

export async function synthesizeListening(text: string, deps?: AudioDeps & { speed?: number }): Promise<string> {
  const clean = String(text ?? "").trim();
  if (!clean) throw new Error("transcript rỗng, không tạo được audio");
  const speed = deps?.speed ?? DEFAULT_SPEED;
  const timeout = deps?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const synth = deps?.synthTurn ?? ((t, id, sp, pr) => voicevoxSynth(t, id, sp, pr, timeout));
  const concat = deps?.concatMp3 ?? ffmpegConcat;
  return cachedOrBuild(cacheKey({ t: clean, s: speed }), async () => concat([await synth(clean, DEFAULT_SPEAKER, speed, { pitch: 0, intonation: 1.0 })]));
}

export async function synthesizeDialogue(
  turns: DialogueTurn[],
  deps?: AudioDeps & { speed?: number; speakerMap?: Record<string, number> },
): Promise<string> {
  const clean = (turns ?? [])
    .filter((t) => t && typeof t.text === "string" && t.text.trim())
    .map((t) => ({
      speaker: String(t.speaker ?? ""),
      text: t.text.trim(),
      mood: (t as DialogueTurn).mood,
      age: (t as DialogueTurn).age,
      speakerId: (t as DialogueTurn).speakerId,
    }));
  if (clean.length === 0) throw new Error("hội thoại rỗng, không tạo được audio");
  const speed = deps?.speed ?? DEFAULT_SPEED;
  const timeout = deps?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const context = clean.map((t) => t.text).join(" ");
  const voices = clean.map((t) =>
    resolveVoice(t.speaker, t.text, context, { mood: t.mood, age: t.age, speakerId: t.speakerId }),
  );
  const map = deps?.speakerMap ?? {
    ...parseSpeakerMap(),
    "男": MALE_SPEAKER,
    "女": FEMALE_SPEAKER,
    "": NARRATOR_SPEAKER,
  };
  const concat = deps?.concatMp3 ?? ffmpegConcat;
  const synth = deps?.synthTurn ?? ((t, id, sp, pr) => voicevoxSynth(t, id, sp, pr, timeout));
  const fallback = map[clean[0].speaker] ?? voices[0].speakerId;
  const gaps = voices.slice(0, -1).map((v) => pauseAfter(v.mood));
  return cachedOrBuild(cacheKey({ d: clean, s: speed, v: voices, g: gaps }), async () => {
    const wavs: Buffer[] = [];
    for (let i = 0; i < clean.length; i++) {
      const v = voices[i];
      const id = clean[i].speakerId ?? map[clean[i].speaker] ?? fallback;
      wavs.push(await synth(clean[i].text, id, v.speed, { pitch: v.pitch, intonation: v.intonation }));
    }
    return concat(wavs, gaps);
  });
}

// Tự chọn: transcript có ≥2 người nói (marker 男/女) → hội thoại đa giọng,
// còn lại → đơn giọng. Server và UI chỉ cần gọi hàm này.
export async function synthesizeAuto(
  text: string,
  deps?: AudioDeps & { speed?: number; speakerMap?: Record<string, number> },
): Promise<string> {
  const turns = parseDialogue(text);
  const speakers = new Set(turns.map((t) => t.speaker).filter(Boolean));
  if (speakers.size >= 2) return synthesizeDialogue(turns, deps);
  return synthesizeListening(text, deps);
}
