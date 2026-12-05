// Storage local cho audio nghe + migration bảng questions (pgvector).
// Giữ mọi thứ trong 1 container app: file nằm ở data/audio, DB chỉ giữ path.
import fs from "node:fs";
import path from "node:path";

export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<unknown>;
}

export async function initQuestionsTable(pool: Queryable): Promise<void> {
  await pool.query("create extension if not exists vector");
  await pool.query(
    `create table if not exists questions (
      id text primary key,
      level text not null default 'N1',
      section text not null,
      qtype text not null,
      stem text not null,
      choices jsonb not null,
      answer int not null,
      explanation_vi text not null,
      tags text[] not null default '{}',
      passage text,
      mondai text,
      audio_url text,
      transcript text,
      embedding vector(768),
      stem_hash text unique
    )`,
  );
  await pool.query("create index if not exists questions_section_idx on questions(section)");
}

const AUDIO_DIR = path.join("data", "audio");
const NAME_RE = /^[a-z0-9-]+\.mp3$/;

export async function saveAudioFile(name: string, bytes: Buffer): Promise<string> {
  if (!NAME_RE.test(name)) throw new Error("ten file audio khong hop le (chi [a-z0-9-].mp3)");
  await fs.promises.mkdir(AUDIO_DIR, { recursive: true });
  await fs.promises.writeFile(path.join(AUDIO_DIR, name), bytes);
  return `/audio/${name}`;
}

export function audioFilePath(urlPath: string): string {
  const base = urlPath.startsWith("/audio/") ? urlPath.slice("/audio/".length) : urlPath;
  if (!NAME_RE.test(base)) throw new Error("duong dan audio khong hop le");
  return path.join(AUDIO_DIR, base);
}
