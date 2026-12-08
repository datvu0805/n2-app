create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  username_norm text not null unique,
  nickname text,
  nickname_norm text unique,
  pw_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  mode text not null default 'mock',
  score int not null,
  total int not null,
  duration_sec int not null,
  client_attempt_id text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists scores_mode_score_idx on scores(mode, score desc);

create extension if not exists vector;

create table if not exists questions (
  id text primary key,
  level text not null default 'N2',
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
);
create index if not exists questions_section_idx on questions(section);

create table if not exists progress (
  user_id text not null,
  question_id text not null,
  srs_level int not null default 0,
  next_due timestamptz,
  wrong_count int not null default 0,
  xp_vocab int not null default 0,
  xp_grammar int not null default 0,
  primary key (user_id, question_id)
);

-- Bang lop hoc N1 (them ngay 2026-12-08)
create table if not exists class_progress (
  user_id uuid not null references users(id),
  lesson_id text not null,
  status text not null default 'open',
  hw_score int not null default 0,
  hw_total int not null default 0,
  weak_tags text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists class_chat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  lesson_id text not null,
  role text not null,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists class_chat_user_lesson_idx on class_chat(user_id, lesson_id, created_at desc);
