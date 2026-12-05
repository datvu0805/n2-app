// Helper dùng chung: nghĩa tiếng Việt từ map data/raw/gloss-vi.json.
// Trả về { text, isVi }. Chưa có map (hoặc chưa dịch) thì giữ nguyên EN + isVi=false
// để script sinh câu gắn tag gloss:en cho dễ lọc dịch sau.
import fs from "node:fs";

let _map = null;
export function loadGlossMap() {
  if (_map) return _map;
  try { _map = JSON.parse(fs.readFileSync("data/raw/gloss-vi.json", "utf8")); }
  catch { _map = {}; }
  return _map;
}

export function viOf(map, en) {
  if (map[en]) return { text: map[en], isVi: true };
  return { text: en, isVi: false };
}

export function glossTag(isVi) { return isVi ? "gloss:vi" : "gloss:en"; }
