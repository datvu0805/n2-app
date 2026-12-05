create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  nickname_norm text not null unique,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  mode text not null default 'mock',
  level text not null default 'n2',
  score int not null,
  total int not null,
  duration_sec int not null,
  client_attempt_id text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists scores_mode_score_idx on scores(mode, score desc);
create index if not exists scores_mode_level_score_idx on scores(mode, level, score desc);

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
