import { it, expect } from "vitest";
import { parseEntries, kanjiChars, entryBand } from "../lib/jmdict";

const XML = `<JMdict>
<entry>
<ent_seq>1583150</ent_seq>
<k_ele>
<keb>残業</keb>
<ke_pri>ichi1</ke_pri>
<ke_pri>news1</ke_pri>
</k_ele>
<r_ele>
<reb>ざんぎょう</reb>
<re_pri>ichi1</re_pri>
</r_ele>
<sense>
<pos>&n;</pos>
<gloss>overtime (work)</gloss>
</sense>
</entry>
<entry>
<ent_seq>1234567</ent_seq>
<r_ele>
<reb>たくさん</reb>
</r_ele>
<sense>
<pos>&adv;</pos>
<gloss>many</gloss>
<gloss>a lot</gloss>
</sense>
</entry>
<entry>
<ent_seq>9999999</ent_seq>
<k_ele>
<keb>薔薇</keb>
</k_ele>
<r_ele>
<reb>ばら</reb>
</r_ele>
<sense>
<pos>&n;</pos>
<gloss>rose</gloss>
</sense>
</entry>
</JMdict>`;

it("parse kanji, reading, glosses, pri", () => {
  const all = parseEntries(XML);
  expect(all).toHaveLength(3);
  expect(all[0]).toMatchObject({
    kanji: ["残業"],
    readings: ["ざんぎょう"],
    glosses: ["overtime (work)"],
    common: true,
  });
  expect(all[1].kanji).toEqual([]);
  expect(all[1].glosses).toEqual(["many", "a lot"]);
  expect(all[1].common).toBe(false);
});

it("kanjiChars tách chữ Hán, bỏ kana/latin", () => {
  expect(kanjiChars("残業する")).toEqual(["残", "業"]);
  expect(kanjiChars("たくさんABC")).toEqual([]);
});

it("entryBand theo chữ Hán khó nhất (jlpt cũ nhỏ nhất)", () => {
  const fakeBand = (ch: string) => ({ 残: 2, 業: 3, 薔: 1, 薇: 1 } as Record<string, number>)[ch] ?? null;
  const all = parseEntries(XML);
  expect(entryBand(all[0], fakeBand)).toBe("N3N2"); // 残=2 khó nhất
  expect(entryBand(all[1], fakeBand)).toBe("UNK"); // kana-only
  expect(entryBand(all[2], fakeBand)).toBe("N1"); // 薔薇=1
});
