/** Each try at paying online. Real ones become a payment once Paystack confirms them. Test ones never do. */
export const PAY_SCHEMA = `
ALTER TABLE projects ADD COLUMN IF NOT EXISTS pay_token TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', '');
CREATE TABLE IF NOT EXISTS online_payments (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  installment_id INTEGER REFERENCES installments(id) ON DELETE SET NULL,
  payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  email TEXT NOT NULL,
  test BOOLEAN NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','failed','paid','extra','sorted')),
  checkout_url TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT '',
  fee_minor BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS online_payments_project ON online_payments(project_id);
CREATE INDEX IF NOT EXISTS online_payments_payment ON online_payments(payment_id);
`;
