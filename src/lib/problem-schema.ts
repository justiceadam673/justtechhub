/** What the problem search has read, and the problems someone wants to work on. */
export const PROBLEM_SCHEMA = `
CREATE TABLE IF NOT EXISTS problem_sources (
  key TEXT PRIMARY KEY,
  result JSONB,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  retry_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS problem_headlines (
  url TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  feed TEXT NOT NULL,
  said_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS problem_headlines_said ON problem_headlines(said_at);
CREATE TABLE IF NOT EXISTS problems_saved (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ref TEXT NOT NULL,
  region TEXT NOT NULL,
  problem JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'idea' CHECK (status IN ('idea','asking','building','launched','dropped')),
  notes TEXT NOT NULL DEFAULT '',
  saved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ref, region)
);
`;
