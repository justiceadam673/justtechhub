import "server-only";
import { db, hasDatabase, type Sql } from "./db";
import { STARTER_WORK, type Work } from "./work";

const columns = (sql: Sql) => sql`w.id, w.slug, w.name, w.what, w.url, w.does, w.story, w.home, w.published, w.project_id,
  coalesce((SELECT json_agg(json_build_object('id', p.id, 'src', coalesce(p.src, '/work/pictures/' || p.id), 'width', p.width, 'height', p.height) ORDER BY p.sort)
    FROM portfolio_pictures p WHERE p.work_id = w.id), '[]') AS pictures`;

/** Projects shown on the website, in the order set under Portfolio. */
export async function getWork(): Promise<Work[]> {
  if (!hasDatabase()) return STARTER_WORK;
  const sql = await db();
  return sql<Work[]>`SELECT ${columns(sql)} FROM portfolio w WHERE w.published ORDER BY w.sort, w.id`;
}

export async function getAllWork(): Promise<Work[]> {
  const sql = await db();
  return sql<Work[]>`SELECT ${columns(sql)} FROM portfolio w ORDER BY w.sort, w.id`;
}

export async function getWorkById(id: number): Promise<Work | undefined> {
  const sql = await db();
  const [row] = await sql<Work[]>`SELECT ${columns(sql)} FROM portfolio w WHERE w.id = ${id}`;
  return row;
}

export async function getPicture(id: string) {
  if (!hasDatabase()) return undefined;
  const sql = await db();
  const [row] = await sql<{ type: string; data: Buffer }[]>`SELECT type, data FROM portfolio_pictures WHERE id = ${id} AND data IS NOT NULL`;
  return row;
}
