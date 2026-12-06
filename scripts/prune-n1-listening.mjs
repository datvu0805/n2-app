// Xóa câu nghe ngắn N1: toàn bộ mondai 聞き取り (li-k ghép Tanaka)
// + 即時応答 dễ (id li-s* chào hỏi sơ cấp). Giữ lõi khó li-t/li-d/li-e/li-g/li-h.
// Dùng: node scripts/prune-n1-listening.mjs
import fs from "node:fs";

const FILE = "data/seed-n1-listening.json";
const arr = JSON.parse(fs.readFileSync(FILE, "utf8"));

const keep = arr.filter((q) => {
  if (q.mondai === "聞き取り") return false;
  if (q.mondai === "即時応答" && String(q.id).startsWith("li-s")) return false;
  return true;
});
const dropped = arr.length - keep.length;

fs.writeFileSync(FILE, JSON.stringify(keep, null, 1) + "\n");
console.log(`kept ${keep.length}, dropped ${dropped} (total was ${arr.length})`);
