import fs from "node:fs";
import { validateQuestion } from "../lib/questions.js";
const seed = JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"));
let bad = 0;
for (const q of seed) { try { validateQuestion(q); } catch (e) { bad++; console.error(q.id, (e as Error).message); } }
console.log(`checked ${seed.length}, bad=${bad}`);
process.exit(bad ? 1 : 0);
