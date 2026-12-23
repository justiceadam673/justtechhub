import { z } from "zod";
import { getPicture } from "@/lib/work-data";

/** An uploaded picture. It never changes, because a new upload gets a new address. */
export async function GET(_: Request, { params }: RouteContext<"/work/pictures/[id]">) {
  const id = z.uuid().safeParse((await params).id);
  const picture = id.success ? await getPicture(id.data) : undefined;
  if (!picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(picture.data), {
    headers: { "Content-Type": picture.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
