// Tách câu thành 4 cụm văn tiết cho câu hỏi sắp xếp (並べ替え).
// Quy tắc: từ nội dung (danh/động/tính từ, phó, liên thể, tiếp nối, cảm thán)
// mở cụm mới; trợ từ/đuôi/ký hiệu dính vào cụm trước. ≠4 cụm → null (bỏ câu).
export interface Token {
  surface: string;
  pos: string;
}

const HEAD_POS = ["名詞", "動詞", "形容詞", "副詞", "連体詞", "接続詞", "感動詞", "形状詞"];

function isHead(pos: string): boolean {
  return HEAD_POS.some((h) => pos === h || pos.startsWith(h + "-") || pos.startsWith(h + " "));
}

export function splitBunsetsu(tokens: Token[]): [string, string, string, string] | null {
  const chunks: string[] = [];
  let cur = "";
  for (const t of tokens) {
    if (!t.surface) continue;
    if (isHead(t.pos) && cur) {
      chunks.push(cur);
      cur = t.surface;
    } else {
      cur += t.surface; // tiếng Nhật không dùng cách — nối liền
    }
  }
  if (cur) chunks.push(cur);
  const out = chunks.map((c) => c.trim()).filter(Boolean);
  if (out.length !== 4) return null;
  return out as [string, string, string, string];
}
