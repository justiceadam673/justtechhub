/** Tables behind the public website: what the owner writes for it, and what visitors send through it. */
export const SITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS content (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  slug TEXT UNIQUE,
  published BOOLEAN NOT NULL DEFAULT false,
  published_on DATE,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS content_kind ON content(kind, sort);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  topic TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  handled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS portfolio (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  what TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  does TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  home BOOLEAN NOT NULL DEFAULT false,
  published BOOLEAN NOT NULL DEFAULT false,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
-- A picture is either a file in public/ (src) or an upload (type and data). Uploads have no project until the form is saved.
CREATE TABLE IF NOT EXISTS portfolio_pictures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id INTEGER REFERENCES portfolio(id) ON DELETE CASCADE,
  src TEXT,
  type TEXT,
  data BYTEA,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (src IS NOT NULL OR (type IS NOT NULL AND data IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS portfolio_pictures_work ON portfolio_pictures(work_id, sort);
`;
