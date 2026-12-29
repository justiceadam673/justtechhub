import "server-only";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { AGREEMENT_SCHEMA } from "./agreement-schema";
import { slugify } from "./content-kinds";
import { GIG_SCHEMA } from "./gig-schema";
import { OUTREACH_SCHEMA } from "./outreach-schema";
import { PAY_SCHEMA } from "./pay-schema";
import { MARKET_PRICES, STARTER_PACKAGES, STARTER_PRICES } from "./price-list";
import { PROBLEM_SCHEMA } from "./problem-schema";
import { SEARCH_GUIDES } from "./search-guides";
import { hasPage, STARTER_ANSWERS, STARTER_CONTENT } from "./site-defaults";
import { SITE_SCHEMA } from "./site-schema";
import { STAFF_SCHEMA } from "./staff-schema";
import { STARTER_WORK, WORK_REFRESH } from "./work";

const BASE_SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS packages (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  price_minor BIGINT CHECK (price_minor >= 0),
  price_from BOOLEAN NOT NULL DEFAULT false,
  features TEXT NOT NULL DEFAULT '',
  delivery TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT true,
  is_placeholder BOOLEAN NOT NULL DEFAULT false,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  business TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  business TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Other',
  package_id INTEGER REFERENCES packages(id) ON DELETE SET NULL,
  problem TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  value_minor BIGINT CHECK (value_minor >= 0),
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new','contacted','proposal','won','lost')),
  next_follow_up DATE,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_stage ON leads(stage);
CREATE TABLE IF NOT EXISTS lead_notes (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lead_notes_lead ON lead_notes(lead_id);
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  package_id INTEGER REFERENCES packages(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  price_minor BIGINT NOT NULL CHECK (price_minor > 0),
  plan TEXT NOT NULL CHECK (plan IN ('70_30','50_30_20')),
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment','in_progress','completed','cancelled')),
  deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_client ON projects(client_id);
CREATE TABLE IF NOT EXISTS installments (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  label TEXT NOT NULL,
  percent INTEGER NOT NULL,
  amount_minor BIGINT NOT NULL,
  due_date DATE,
  UNIQUE (project_id, seq)
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  installment_id INTEGER NOT NULL REFERENCES installments(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  paid_on DATE NOT NULL,
  method TEXT NOT NULL DEFAULT 'Bank transfer',
  reference TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_installment ON payments(installment_id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS map_ref TEXT UNIQUE;
CREATE TABLE IF NOT EXISTS map_searches (
  key TEXT PRIMARY KEY,
  result JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TABLE IF EXISTS map_releases;
CREATE TABLE IF NOT EXISTS map_index (
  release TEXT PRIMARY KEY,
  parts JSONB NOT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
const SCHEMA = [BASE_SCHEMA, STAFF_SCHEMA, SITE_SCHEMA, AGREEMENT_SCHEMA, PAY_SCHEMA, OUTREACH_SCHEMA, GIG_SCHEMA, PROBLEM_SCHEMA].join("\n");
/** Changes with the text above, the price update, the added guides and the new portfolio pictures, so an edit to any of them is applied on the next start. */
const SCHEMA_VERSION = createHash("sha256").update(SCHEMA).update(JSON.stringify([MARKET_PRICES, SEARCH_GUIDES, WORK_REFRESH])).digest("hex").slice(0, 16);

function connect(url: string) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /sslmode=disable/.test(url);
  return postgres(url, {
    max: process.env.VERCEL ? 3 : 10,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false, // works with connection poolers such as Neon's
    ssl: local ? false : "require",
    onnotice: () => {},
    types: {
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      day: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
}

export type Sql = ReturnType<typeof connect>;

declare global {
  var __jthDb: { sql: Sql; ready: Promise<void> | null } | undefined;
}

export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

/** Creates or updates the tables and adds the starter prices and content once. The lock keeps servers that start together from clashing. */
async function migrate(sql: Sql) {
  const [table] = await sql`SELECT to_regclass('settings') AS name`;
  if (table.name) {
    const [row] = await sql`SELECT value FROM settings WHERE key = '_schema'`;
    if (row?.value === SCHEMA_VERSION) return;
  }
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(74726801)`;
    await tx.unsafe(SCHEMA);
    const written = await tx`INSERT INTO settings (key, value) VALUES ('_seeded_content', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (written.length) {
      for (const c of STARTER_CONTENT) {
        await tx`INSERT INTO content (kind, title, detail, body, slug, published, published_on, sort)
          VALUES (${c.kind}, ${c.title}, ${c.detail}, ${c.body}, ${hasPage(c.kind) ? slugify(c.title) : null}, ${c.published}, ${c.published_on}, ${c.sort})`;
      }
    }
    const priced = await tx`INSERT INTO settings (key, value) VALUES ('_seeded_prices', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (priced.length) {
      // The first version of the site had three made-up packages. They go unless the owner has made them real.
      await tx`DELETE FROM packages WHERE is_placeholder AND name IN ('Launch', 'Operate', 'Invent')`;
      for (const p of STARTER_PACKAGES) {
        await tx`INSERT INTO packages (code, name, tagline, price_minor, price_from, features, delivery, sort)
          VALUES (${p.code}, ${p.name}, ${p.tagline}, ${p.price_minor}, ${p.price_from}, ${p.features}, ${p.delivery}, ${p.sort})`;
      }
      for (const [i, item] of STARTER_PRICES.entries()) await tx`INSERT INTO price_items ${tx({ ...item, sort: i })} ON CONFLICT DO NOTHING`;
      // Questions the guide answers, unless the owner already has.
      for (const [title, body] of STARTER_ANSWERS)
        await tx`UPDATE content SET body = ${body}, published = true WHERE kind = 'faq' AND title = ${title} AND body = ''`;
    }
    const shown = await tx`INSERT INTO settings (key, value) VALUES ('_seeded_work', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (shown.length) {
      for (const [sort, w] of STARTER_WORK.entries()) {
        const [row] = await tx`INSERT INTO portfolio (slug, name, what, url, does, home, published, sort)
          VALUES (${w.slug}, ${w.name}, ${w.what}, ${w.url}, ${w.does}, ${w.home}, ${w.published}, ${sort}) RETURNING id`;
        for (const p of w.pictures)
          await tx`INSERT INTO portfolio_pictures (work_id, src, width, height) VALUES (${row.id}, ${p.src}, ${p.width}, ${p.height})`;
      }
    }
    const redrawn = await tx`INSERT INTO settings (key, value) VALUES ('_work_dec_2026', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (redrawn.length && !shown.length) {
      for (const [from, to] of WORK_REFRESH.pictures)
        await tx`UPDATE portfolio_pictures SET src = ${to}, width = 1920, height = 1200 WHERE src = ${from}`;
      // Only words nobody has changed. "What it does" has one thing on each line, so a whole line has to match.
      for (const [slug, column, from, to] of WORK_REFRESH.words) {
        if (column === "does") {
          await tx`UPDATE portfolio SET does = array_to_string(array_replace(string_to_array(replace(does, chr(13), ''), chr(10)), ${from}, ${to}), chr(10))
            WHERE slug = ${slug} AND ${from} = ANY(string_to_array(replace(does, chr(13), ''), chr(10)))`;
        } else {
          await tx`UPDATE portfolio SET ${tx(column)} = ${to} WHERE slug = ${slug} AND ${tx(column)} = ${from}`;
        }
      }
    }
    const compared = await tx`INSERT INTO settings (key, value) VALUES ('_market_prices', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (compared.length) {
      // Only prices nobody has changed since they were added.
      for (const [code, from, to] of MARKET_PRICES) {
        await tx`UPDATE packages SET price_minor = ${to} WHERE code = ${code} AND price_minor = ${from}`;
        await tx`UPDATE price_items SET price_minor = ${to} WHERE code = ${code} AND price_minor = ${from}`;
      }
    }
    const guided = await tx`INSERT INTO settings (key, value) VALUES ('_search_guides', '1') ON CONFLICT DO NOTHING RETURNING key`;
    if (guided.length) {
      for (const g of STARTER_CONTENT.filter((c) => SEARCH_GUIDES.some((s) => s.title === c.title)))
        await tx`INSERT INTO content (kind, title, detail, body, slug, published, published_on, sort)
          VALUES (${g.kind}, ${g.title}, ${g.detail}, ${g.body}, ${slugify(g.title)}, true, ${g.published_on}, ${g.sort}) ON CONFLICT (slug) DO NOTHING`;
    }
    await tx`INSERT INTO settings (key, value) VALUES ('_schema', ${SCHEMA_VERSION})
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  });
}

export async function db(): Promise<Sql> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See README.md for how to connect a Postgres database.");
  const state = (globalThis.__jthDb ??= { sql: connect(url), ready: null });
  state.ready ??= migrate(state.sql);
  try {
    await state.ready;
  } catch (error) {
    state.ready = null; // try again on the next request
    throw error;
  }
  return state.sql;
}
