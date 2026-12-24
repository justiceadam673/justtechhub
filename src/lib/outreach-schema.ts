/** Messages to businesses found on the map, and who asked not to get any. */
export const OUTREACH_SCHEMA = `
ALTER TABLE leads ADD COLUMN IF NOT EXISTS map_kind TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS has_website BOOLEAN NOT NULL DEFAULT false;
UPDATE leads SET has_website = true WHERE source = 'Outreach' AND NOT has_website AND problem LIKE 'Has a website:%';
CREATE TABLE IF NOT EXISTS outreach (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp','email')),
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE outreach ADD COLUMN IF NOT EXISTS sent BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS outreach_lead ON outreach(lead_id);
CREATE INDEX IF NOT EXISTS outreach_opened ON outreach(opened_at);
CREATE TABLE IF NOT EXISTS outreach_stops (
  contact TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
