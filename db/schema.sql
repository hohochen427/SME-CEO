-- Knowledge Hub v3 schema for Neon (Postgres)
-- Run this once in the Neon SQL Editor before using the app with a database.
--
-- Design notes:
--  * Card and version are separate tables so a published version is never
--    overwritten by an edit — a change creates a new row in knowledge_versions
--    and the card just re-points its draft_version_id / published_version_id.
--  * List-ish fields (tags, applies_to, related_cards, created_card_ids) are
--    jsonb rather than junction tables: they are short, always read as a whole,
--    and never queried by element in this app.
--  * Dates that the UI treats as plain strings (valid_from / valid_until) stay
--    text so an empty value round-trips as '' instead of needing NULL handling.

create table if not exists knowledge_cards (
  id                  text primary key,
  published_version_id text,
  draft_version_id    text,
  created_at          timestamptz not null default now(),
  created_by          text,
  archived            boolean     not null default false
);

create table if not exists knowledge_versions (
  id               text primary key,
  card_id          text not null references knowledge_cards(id) on delete cascade,
  version          text not null,
  request_type     text not null default 'create',   -- create | update
  title            text not null default '',
  category         text not null default '',
  tags             jsonb not null default '[]'::jsonb,
  summary          text not null default '',
  content          text not null default '',
  owner            text not null default '',
  applies_to       jsonb not null default '[]'::jsonb,
  visibility       text not null default 'Internal',
  priority         text not null default 'Medium',
  confidence       text not null default 'Medium',
  valid_from       text not null default '',
  valid_until      text not null default '',
  reviewer         text not null default '',
  related_cards    jsonb not null default '[]'::jsonb,
  source_type      text not null default 'manual',   -- seed | manual | file
  source_file_name text not null default '',
  source_import_id text not null default '',
  source_excerpt   text not null default '',
  change_reason    text not null default '',
  -- Published | Draft | PendingReview | ChangesRequested | Archived
  status           text not null default 'Draft',
  created_at       timestamptz,
  created_by       text not null default '',
  reviewed_at      timestamptz,
  reviewed_by      text not null default '',
  review_comment   text not null default '',
  previous_version text not null default ''
);

create index if not exists knowledge_versions_card_id_idx on knowledge_versions (card_id);
create index if not exists knowledge_versions_status_idx  on knowledge_versions (status);

create table if not exists knowledge_imports (
  id               text primary key,
  file_name        text not null default '',
  file_type        text not null default '',
  file_size        bigint not null default 0,
  imported_at      timestamptz,
  imported_by      text not null default '',
  status           text not null default 'Parsed',   -- Parsed | Failed
  extracted_text   text not null default '',
  created_card_ids jsonb not null default '[]'::jsonb,
  error_message    text not null default ''
);

create table if not exists knowledge_reviews (
  id          text primary key,
  version_id  text not null,
  card_id     text not null,
  action      text not null,                          -- approve | requestChanges | reject
  comment     text not null default '',
  reviewed_by text not null default '',
  reviewed_at timestamptz
);

create index if not exists knowledge_reviews_card_id_idx on knowledge_reviews (card_id);
