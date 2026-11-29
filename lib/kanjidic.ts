// Parse KANJIDIC2 tối thiểu (không dependency): đủ literal, grade, freq,
// jlpt cũ (1-4), readings on/kun, meanings tiếng Anh.
// Lưu ý: file mới không còn <jlptn>; jlpt=2 gộp N2+N3 nên band đặt tên "N3N2".
export type KanjiBand = "N5" | "N4" | "N3N2" | "N1" | "UNK";

export interface KanjiInfo {
  char: string;
  jlpt: number | null;
  grade: number | null;
  freq: number | null;
  on: string[];
  kun: string[];
  meanings: string[];
  band: KanjiBand;
}

export function bandOf(jlpt: number | null): KanjiBand {
  if (jlpt === 4) return "N5";
  if (jlpt === 3) return "N4";
  if (jlpt === 2) return "N3N2";
  if (jlpt === 1) return "N1";
  return "UNK";
}

const num = (block: string, tag: string): number | null => {
  const m = new RegExp(`<${tag}>(\\d+)</${tag}>`).exec(block);
  return m ? Number(m[1]) : null;
};

const all = (block: string, re: RegExp): string[] => {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const rx = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  while ((m = rx.exec(block)) !== null) out.push(m[1]);
  return out;
};

export function parseKanjidic(xml: string): KanjiInfo[] {
  const out: KanjiInfo[] = [];
  const blocks = xml.split(/<character>/).slice(1);
  for (const b of blocks) {
    const body = b.split("</character>")[0];
    const lit = /<literal>([^<]+)<\/literal>/.exec(body);
    if (!lit) continue;
    const jlpt = num(body, "jlpt");
    out.push({
      char: lit[1],
      jlpt,
      grade: num(body, "grade"),
      freq: num(body, "freq"),
      on: all(body, /<reading r_type="ja_on">([^<]+)<\/reading>/),
      kun: all(body, /<reading r_type="ja_kun">([^<]+)<\/reading>/),
      meanings: all(body, /<meaning>([^<]+)<\/meaning>/),
      band: bandOf(jlpt),
    });
  }
  return out;
}
