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
