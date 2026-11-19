import type { Query } from "../query";
import { type SlugApp, slugAppSelect } from "./app";

export async function readAppBySlug(query: Query, slug: string): Promise<SlugApp | null> {
  const [app] = await query<SlugApp>(`${slugAppSelect} where slug = $1`, [slug]);

  return app ?? null;
}
