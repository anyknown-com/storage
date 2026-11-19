import type { Query } from "../query";
import { type SlugApp, slugAppSelect } from "./app";

const select = `${slugAppSelect} where slug = $1 and not purge_pending`;

export async function readAppBySlug(query: Query, slug: string): Promise<SlugApp | null> {
  const [app] = await query<SlugApp>(select, [slug]);

  return app ?? null;
}
