// Parse JMdict tối thiểu (không dependency): kanji, readings, glosses, pri.
// Band N2 xấp xỉ: chữ Hán khó nhất (jlpt cũ nhỏ nhất) quyết định band của từ.
import type { KanjiBand } from "./kanjidic";

export interface DictEntry {
  kanji: string[];
  readings: string[];
  glosses: string[];
  pri: string[];
  common: boolean;
}

const COMMON_PRI = /^(ichi1|news1|spec1|spec2|gai1|nf\d+)$/;

const all = (block: string, re: RegExp): string[] => {
  const out: string[] = [];
  const rx = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  let m: RegExpExecArray | null;
  while ((m = rx.exec(block)) !== null) out.push(m[1]);
  return out;
};

export function kanjiChars(s: string): string[] {
  const out: string[] = [];
  for (const ch of String(s)) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x4e00 && cp <= 0x9fff) out.push(ch);
  }
  return out;
}

export function parseEntries(xml: string): DictEntry[] {
  const out: DictEntry[] = [];
  for (const chunk of xml.split(/<entry>/).slice(1)) {
    const body = chunk.split("</entry>")[0];
    const pri = all(body, /<(?:ke_pri|re_pri)>([^<]+)<\/(?:ke_pri|re_pri)>/);
    out.push({
      kanji: all(body, /<keb>([^<]+)<\/keb>/),
      readings: all(body, /<reb>([^<]+)<\/reb>/),
      glosses: all(body, /<gloss>([^<]+)<\/gloss>/),
      pri,
      common: pri.some((p) => COMMON_PRI.test(p)),
    });
  }
  return out;
}

const BAND_ORDER: KanjiBand[] = ["N1", "N3N2", "N4", "N5", "UNK"];
const TO_BAND: Record<number, KanjiBand> = { 1: "N1", 2: "N3N2", 3: "N4", 4: "N5" };

export function entryBand(e: DictEntry, jlptOf: (ch: string) => number | null): KanjiBand {
  let hardest: number | null = null;
  const seen = new Set<string>();
  for (const k of e.kanji) for (const ch of kanjiChars(k)) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    const j = jlptOf(ch);
    if (j !== null && (hardest === null || j < hardest)) hardest = j;
  }
  if (hardest === null) return "UNK";
  return TO_BAND[hardest] ?? "UNK";
}

export { BAND_ORDER };
