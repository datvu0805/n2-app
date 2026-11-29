// Tách transcript nghe thành lượt thoại theo marker 男/女.
// Không marker → 1 lượt dẫn chuyện (speaker ""). Dùng cho hội thoại đa giọng.
import type { Mood, AgeGroup } from "./mood.ts";
export interface DialogueTurn {
  speaker: string;
  text: string;
  mood?: Mood;
  age?: AgeGroup;
  speakerId?: number;
}

const MARK_RE = /(男|女)\s*[「『]([^」』]+)[」』]/g;

export function parseDialogue(transcript: string): DialogueTurn[] {
  const src = String(transcript ?? "").trim();
  if (!src) return [];
  const turns: DialogueTurn[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const rx = new RegExp(MARK_RE.source, "g");
  while ((m = rx.exec(src)) !== null) {
    const lead = src.slice(last, m.index).trim();
    if (lead) turns.push({ speaker: "", text: lead });
    turns.push({ speaker: m[1], text: m[2].trim() });
    last = m.index + m[0].length;
  }
  const tail = src.slice(last).trim();
  if (tail) turns.push({ speaker: "", text: tail });
  return turns;
}
