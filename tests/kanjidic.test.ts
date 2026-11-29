import { it, expect } from "vitest";
import { parseKanjidic, bandOf } from "../lib/kanjidic";

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<kanjidic2>
<character>
<literal>残</literal>
<misc>
<grade>8</grade>
<stroke_count>10</stroke_count>
<freq>525</freq>
<jlpt>2</jlpt>
</misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">ザン</reading>
<reading r_type="ja_kun">のこ.る</reading>
<meaning>remainder</meaning>
<meaning>leftover</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>業</literal>
<misc>
<grade>3</grade>
<jlpt>3</jlpt>
</misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">ギョウ</reading>
<reading r_type="ja_kun">わざ</reading>
<meaning>business</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>侮</literal>
<misc>
<grade>8</grade>
</misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">カイ</reading>
<meaning>meet</meaning>
</rmgroup>
</reading_meaning>
</character>
</kanjidic2>`;

it("parse literal, jlpt, grade, freq, on/kun, meanings", () => {
  const all = parseKanjidic(XML);
  expect(all).toHaveLength(3);
  const zan = all.find((k) => k.char === "残")!;
  expect(zan.jlpt).toBe(2);
  expect(zan.grade).toBe(8);
  expect(zan.freq).toBe(525);
  expect(zan.on).toEqual(["ザン"]);
  expect(zan.kun).toEqual(["のこ.る"]);
  expect(zan.meanings).toEqual(["remainder", "leftover"]);
});

it("band: jlpt cũ 4→N5, 3→N4, 2→N3N2, 1→N1, thiếu→UNK", () => {
  expect(bandOf(4)).toBe("N5");
  expect(bandOf(3)).toBe("N4");
  expect(bandOf(2)).toBe("N3N2");
  expect(bandOf(1)).toBe("N1");
  expect(bandOf(null)).toBe("UNK");
  const all = parseKanjidic(XML);
  expect(all.find((k) => k.char === "残")!.band).toBe("N3N2");
  expect(all.find((k) => k.char === "業")!.band).toBe("N4");
  expect(all.find((k) => k.char === "侮")!.band).toBe("UNK");
});
