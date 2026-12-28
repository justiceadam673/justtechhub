import { hasDatabase } from "@/lib/db";
import { readPapers } from "@/lib/problems";

export const maxDuration = 60;

/**
 * Vercel calls this every hour (see vercel.json), because newspapers list only their newest headlines.
 * Anyone may call it: each paper is read at most once an hour, and the caller is told nothing.
 */
export async function POST(request: Request) {
  const added = hasDatabase() ? await readPapers() : {};
  const papers = Object.entries(added).map(([paper, count]) => `${paper} ${count}`);
  console.info(`Headline reading added ${papers.join(", ") || "nothing"} for ${request.headers.get("user-agent")?.slice(0, 80) ?? "unknown"}`);
  return new Response("OK");
}
