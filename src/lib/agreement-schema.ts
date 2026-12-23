/** Applications sit on the lead they create. An agreement keeps its own copy of everything both sides agreed to. */
export const AGREEMENT_SCHEMA = `
ALTER TABLE leads ADD COLUMN IF NOT EXISTS plan TEXT CHECK (plan IN ('70_30','50_30_20'));
ALTER TABLE leads ADD COLUMN IF NOT EXISTS wanted_by DATE;
CREATE TABLE IF NOT EXISTS agreements (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
  package_id INTEGER REFERENCES packages(id) ON DELETE SET NULL,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent','signed','accepted','withdrawn')),
  title TEXT NOT NULL,
  scope TEXT NOT NULL,
  price_minor BIGINT NOT NULL CHECK (price_minor > 0),
  currency TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('70_30','50_30_20')),
  delivery TEXT NOT NULL DEFAULT '',
  terms TEXT NOT NULL,
  company_name TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_business TEXT NOT NULL DEFAULT '',
  client_email TEXT NOT NULL DEFAULT '',
  client_phone TEXT NOT NULL DEFAULT '',
  client_address TEXT NOT NULL DEFAULT '',
  signature_name TEXT NOT NULL DEFAULT '',
  signature_drawing TEXT NOT NULL DEFAULT '',
  signed_at TIMESTAMPTZ,
  signed_ip TEXT NOT NULL DEFAULT '',
  signed_device TEXT NOT NULL DEFAULT '',
  accepted_by INTEGER REFERENCES users(id),
  accepted_name TEXT NOT NULL DEFAULT '',
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status IN ('sent','withdrawn') OR signed_at IS NOT NULL),
  CHECK (status <> 'accepted' OR accepted_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS agreements_status ON agreements(status);
CREATE INDEX IF NOT EXISTS agreements_lead ON agreements(lead_id);
`;
