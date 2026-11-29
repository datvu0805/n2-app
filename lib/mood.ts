// Gán mood (cảm xúc) + độ tuổi cho từng lượt thoại để giọng VOICEVOX giống thật.
// Cách 2: turn có thể ghi sẵn mood/age; thiếu thì tự đoán bằng heuristic từ vựng/ngữ cảnh.
export type Mood =
  | "neutral"
  | "question"
  | "happy"
  | "excited"
  | "sad"
  | "angry"
  | "apologetic"
  | "polite";

export type AgeGroup = "child" | "young" | "adult" | "senior";

export interface Prosody {
  speed: number;
  pitch: number; // pitchScale offset quanh 0 (VOICEVOX: -0.15..0.15 an toàn)
  intonation: number;
}

export interface ResolvedVoice extends Prosody {
  mood: Mood;
  age: AgeGroup;
  speakerId: number;
}

const BASE_SPEED = Number(process.env.MOOD_BASE_SPEED ?? 0.97);

const CHILD_PITCH = 0.12;
const SENIOR_PITCH = -0.07;
const SENIOR_SPEED_DELTA = -0.05;
const CHILD_SPEED_DELTA = 0.03;

function envId(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isInteger(v) ? v : fallback;
}

const QUESTION_RE = /[?？]|か(\?|？|$)|の\?|ますか|ですか/;
const ANGRY_RE = /いい加減|許さ|ふざけるな|ばか|怒|絶対に|しなさい!|しなさい！/;
const APOLOGETIC_RE = /すみません|すいません|ごめん|申し訳|お詫び|お許し/;
const SAD_RE = /残念|悲し|寂し|さみし|つらい|辛い|不合格|亡く|別れ|ごめんなさい|…$/;
const HAPPY_RE = /やった|よかった|嬉し|うれし|楽しい|たのし|大好き|最高|おめでとう|いいね/;
const EXCITED_RE = /すごい!|すごい！|わくわく|ドキドキ|やばい!|やばい！/;

export function detectMood(text: string): Mood {
  const t = String(text ?? "").trim();
  if (!t) return "neutral";
  if (ANGRY_RE.test(t)) return "angry";
  if (EXCITED_RE.test(t)) return "excited";
  if (APOLOGETIC_RE.test(t)) return "apologetic";
  if (SAD_RE.test(t)) return "sad";
  if (HAPPY_RE.test(t)) return t.includes("!") || t.includes("！") ? "excited" : "happy";
  if (QUESTION_RE.test(t)) return "question";
  if (/です|ます|ございます/.test(t)) return "polite";
  if (/!|！/.test(t)) return "happy";
  return "neutral";
}

const CHILD_RE = /子供|子ども|こども|小学生|幼稚園|ぼく.{0,8}がっこう|ぼうや|お子さん|息子さん.*小|娘さん.*小/;
const SENIOR_RE = /おじいさん|おばあさん|年配|定年|昔はな|わしは|じゃよ|孫/;
const YOUNG_RE = /高校生|大学生|学生|高校|大学|先輩|後輩|先生|就活|受験|じゅけん/;

export function detectAgeRole(text: string, context = ""): AgeGroup {
  const src = `${context} ${text}`;
  if (CHILD_RE.test(src)) return "child";
  if (SENIOR_RE.test(src)) return "senior";
  if (YOUNG_RE.test(src)) return "young";
  return "adult";
}

export function prosodyFor(mood: Mood): Prosody {
  switch (mood) {
    case "question": return { speed: BASE_SPEED, pitch: 0.08, intonation: 1.15 };
    case "happy": return { speed: BASE_SPEED + 0.04, pitch: 0.06, intonation: 1.25 };
    case "excited": return { speed: BASE_SPEED + 0.07, pitch: 0.1, intonation: 1.35 };
    case "sad": return { speed: BASE_SPEED - 0.08, pitch: -0.06, intonation: 0.85 };
    case "angry": return { speed: BASE_SPEED + 0.03, pitch: -0.03, intonation: 1.4 };
    case "apologetic": return { speed: BASE_SPEED - 0.05, pitch: -0.02, intonation: 0.9 };
    case "polite": return { speed: BASE_SPEED, pitch: 0, intonation: 1.05 };
    default: return { speed: BASE_SPEED, pitch: 0, intonation: 1.0 };
  }
}

function baseSpeakerId(speaker: string): number {
  const male = envId("VOICEVOX_MALE", 13);
  const female = envId("VOICEVOX_FEMALE", 3);
  const narrator = envId("VOICEVOX_NARRATOR", 8);
  if (speaker === "男") return male;
  if (speaker === "女") return female;
  if (speaker === "A") return envId("VOICEVOX_SPEAKER", 1);
  if (speaker === "B") return female;
  if (!speaker) return narrator;
  const map = parseEnvSpeakerMap();
  return map[speaker] ?? narrator;
}

function parseEnvSpeakerMap(): Record<string, number> {
  const raw = process.env.VOICEVOX_SPEAKERS ?? "A=1,B=3";
  const map: Record<string, number> = {};
  for (const part of raw.split(",")) {
    const [k, v] = part.split("=").map((s) => s.trim());
    if (k && Number.isInteger(Number(v))) map[k] = Number(v);
  }
  return map;
}

function ageSpeakerOverride(speaker: string, age: AgeGroup): number | null {
  if (age === "child") {
    if (speaker === "男") { const v = Number(process.env.VOICEVOX_MALE_CHILD); if (Number.isInteger(v)) return v; }
    if (speaker === "女" || speaker === "B") { const v = Number(process.env.VOICEVOX_FEMALE_CHILD); if (Number.isInteger(v)) return v; }
  }
  if (age === "senior") {
    if (speaker === "男") { const v = Number(process.env.VOICEVOX_MALE_SENIOR); if (Number.isInteger(v)) return v; }
    if (speaker === "女" || speaker === "B") { const v = Number(process.env.VOICEVOX_FEMALE_SENIOR); if (Number.isInteger(v)) return v; }
  }
  return null;
}

export function resolveVoice(
  speaker: string,
  text: string,
  context = "",
  hint?: { mood?: Mood; age?: AgeGroup; speakerId?: number },
): ResolvedVoice {
  const mood = hint?.mood ?? detectMood(text);
  const age = hint?.age ?? detectAgeRole(text, context);
  const p = prosodyFor(mood);
  let pitch = p.pitch;
  let speed = p.speed;
  if (age === "child") { pitch += CHILD_PITCH; speed += CHILD_SPEED_DELTA; }
  if (age === "senior") { pitch += SENIOR_PITCH; speed += SENIOR_SPEED_DELTA; }
  if (age === "young" && mood === "neutral") speed += 0.02;
  const speakerId = hint?.speakerId ?? ageSpeakerOverride(speaker, age) ?? baseSpeakerId(speaker);
  return { mood, age, speakerId, speed: round2(speed), pitch: round2(pitch), intonation: p.intonation };
}

// Khoảng nghỉ sau mỗi lượt (ms) — sau câu hỏi nghỉ lâu hơn để người nghe kịp suy nghĩ,
// sau câu buồn/xin lỗi nghỉ nhẹ; giận thì ngắt ngắn, dồn dập.
export function pauseAfter(mood: Mood): number {
  switch (mood) {
    case "question": return 600;
    case "sad":
    case "apologetic": return 450;
    case "angry": return 300;
    default: return 350;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
