// Tích hợp Ollama local: giải thích đáp án, sinh biến thể, embedding chống trùng.
// Nguyên tắc: KHÔNG bao giờ throw ra ngoài — Ollama tắt/timeout thì fallback.
import type { Question } from "./questions";

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://ollama:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen3:4b-instruct-q4_K_M";
const EMBED_MODEL = process.env.EMBED_MODEL ?? "nomic-embed-text";
const TIMEOUT_MS = 8000;
const PARAPHRASE_THRESHOLD = 0.93;

export interface AiOpts {
  timeoutMs?: number;
}

async function postJson(path: string, body: unknown, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${OLLAMA_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`ollama ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(t);
  }
}

export async function explainAnswer(q: Question, opts?: AiOpts): Promise<string> {
  const timeoutMs = opts?.timeoutMs ?? TIMEOUT_MS;
  try {
    const data = (await postJson("/api/generate", {
      model: OLLAMA_MODEL,
      prompt:
        `Giải thích ngắn gọn (2-3 câu, tiếng Việt, trình độ N2) vì sao đáp án ` +
        `«${q.choices[q.answer]}» đúng cho câu sau:\n${q.stem}\nChỉ trả lời phần giải thích, ` +
        `không được gọi một lựa chọn khác là đáp án đúng.`,
      stream: false,
    }, timeoutMs)) as { response?: unknown };
    if (typeof data.response !== "string" || !data.response.trim()) return q.explanation_vi;
    const text = data.response.trim();
    // Chắn ảo giác: nếu AI gọi một lựa chọn KHÁC là đáp án mà không nhắc đáp án đúng → bỏ, dùng câu seed.
    const correct = q.choices[q.answer];
    const namesOther = q.choices.some((c, i) => i !== q.answer && c && text.includes(c));
    if (namesOther && !text.includes(correct)) return q.explanation_vi;
    return text;
  } catch {
    return q.explanation_vi;
  }
}

async function embed(text: string, timeoutMs: number): Promise<number[] | null> {
  try {
    const data = (await postJson("/api/embed", { model: EMBED_MODEL, input: text }, timeoutMs)) as {
      embedding?: unknown;
      embeddings?: unknown;
    };
    const vec = Array.isArray(data.embedding)
      ? data.embedding
      : Array.isArray(data.embeddings) && Array.isArray(data.embeddings[0])
        ? data.embeddings[0]
        : null;
    if (!vec || vec.length === 0 || !vec.every((x) => typeof x === "number")) return null;
    return vec as number[];
  } catch {
    return null;
  }
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function isParaphraseDuplicate(a: string, b: string, opts?: AiOpts): Promise<boolean> {
  const timeoutMs = opts?.timeoutMs ?? TIMEOUT_MS;
  const [va, vb] = await Promise.all([embed(a, timeoutMs), embed(b, timeoutMs)]);
  if (!va || !vb) return false;
  return cosine(va, vb) > PARAPHRASE_THRESHOLD;
}

export async function generateVariant(q: Question, opts?: AiOpts): Promise<Question> {
  const timeoutMs = opts?.timeoutMs ?? TIMEOUT_MS;
  try {
    const data = (await postJson("/api/generate", {
      model: OLLAMA_MODEL,
      prompt:
        `Viết lại câu trắc nghiệm tiếng Nhật sau thành một biến thể khác ý tương đương. ` +
        `Được đảo thứ tự các lựa chọn. Trả về DUY NHẤT một object JSON ` +
        `{"stem": string, "choices": [đúng 4 chuỗi], "answer": chỉ số 0-3 của đáp án đúng trong choices mới}.\n` +
        `Câu gốc: ${q.stem}\nLựa chọn gốc: ${JSON.stringify(q.choices)}\nĐáp án gốc: ${JSON.stringify(q.choices[q.answer])}`,
      stream: false,
      format: "json",
    }, timeoutMs)) as { response?: unknown };
    if (typeof data.response !== "string") return q;
    const parsed = JSON.parse(data.response) as { stem?: unknown; choices?: unknown; answer?: unknown };
    if (typeof parsed.stem !== "string" || !parsed.stem.trim()) return q;
    if (!Array.isArray(parsed.choices) || parsed.choices.length !== 4) return q;
    if (!parsed.choices.every((c) => typeof c === "string" && c.trim())) return q;
    // Không tin đáp án cũ: buộc AI chỉ rõ đáp án trong choices mới, sai định dạng thì bỏ biến thể.
    if (!Number.isInteger(parsed.answer) || (parsed.answer as number) < 0 || (parsed.answer as number) > 3) return q;
    if (parsed.stem === q.stem) return q;
    return { ...q, stem: parsed.stem, choices: parsed.choices as [string, string, string, string], answer: parsed.answer as 0 | 1 | 2 | 3 };
  } catch {
    return q;
  }
}

// Chat hỏi đáp trong buổi học: system = ngữ cảnh buổi (Task 2 dựng),
// user = câu hỏi học viên. Không bao giờ throw — lỗi/timeout/rỗng
// thì fallback true kèm câu hướng dẫn đọc lại bài giảng.
export async function chatLesson(
  ctx: string,
  message: string,
  opts?: AiOpts,
): Promise<{ text: string; fallback: boolean }> {
  const timeoutMs = opts?.timeoutMs ?? TIMEOUT_MS;
  const fallbackText =
    "AI chưa trả lời được lúc này (máy AI tắt hoặc bận). " +
    "Bạn đọc lại phần bài giảng phía trên, rồi hỏi lại sau nhé.";
  try {
    const data = (await postJson("/api/generate", {
      model: OLLAMA_MODEL,
      system: ctx,
      prompt: message,
      stream: false,
    }, timeoutMs)) as { response?: unknown };
    if (typeof data.response !== "string" || !data.response.trim()) return { text: fallbackText, fallback: true };
    return { text: data.response.trim(), fallback: false };
  } catch {
    return { text: fallbackText, fallback: true };
  }
}
