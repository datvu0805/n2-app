// Tạo audio nghe bằng VOICEVOX local: đơn câu 1 giọng + hội thoại đa giọng.
// Mỗi lượt thoại map sang 1 speaker id khác nhau, ghép bằng FFmpeg thành 1 file mp3.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { saveAudioFile, audioFilePath } from "./storage.ts";
import { parseDialogue, type DialogueTurn } from "./dialogue.ts";
import { resolveVoice, prosodyFor, type Mood, type AgeGroup } from "./mood.ts";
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
  concatMp3?: (wavs: Buffer[]) => Promise<Buffer>;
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

function ffmpegConcat(wavs: Buffer[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aud-"));
    try {
      const files = wavs.map((w, i) => {
        const f = path.join(dir, `p${i}.wav`);
        fs.writeFileSync(f, w);
        return f;
      });
      const listFile = path.join(dir, "list.txt");
      fs.writeFileSync(listFile, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
      const out = path.join(dir, "out.mp3");
      execFile("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c:a", "libmp3lame", out],
        { timeout: 60000 },
        (err) => {
          if (err) { fs.rmSync(dir, { recursive: true, force: true }); reject(new Error("audio unavailable")); return; }
          try {
            const bytes = fs.readFileSync(out);
            fs.rmSync(dir, { recursive: true, force: true });
            resolve(bytes);
          } catch (e) { reject(e instanceof Error ? e : new Error("audio unavailable")); }
        });
    } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true });
      reject(e instanceof Error ? e : new Error("audio unavailable"));
    }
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
  return cachedOrBuild(cacheKey({ d: clean, s: speed, v: voices }), async () => {
    const wavs: Buffer[] = [];
    for (let i = 0; i < clean.length; i++) {
      const v = voices[i];
      const id = clean[i].speakerId ?? map[clean[i].speaker] ?? fallback;
      wavs.push(await synth(clean[i].text, id, v.speed, { pitch: v.pitch, intonation: v.intonation }));
    }
    return concat(wavs);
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
