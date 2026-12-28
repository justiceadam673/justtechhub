/** Work that people have posted, and what a look at a business's website found. */
export const GIG_SCHEMA = `
CREATE TABLE IF NOT EXISTS gig_feeds (
  source TEXT PRIMARY KEY,
  gigs JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS site_checks (
  url TEXT PRIMARY KEY,
  faults TEXT[],
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS gig_title TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS gig_kind TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS site_faults TEXT[];
`;
