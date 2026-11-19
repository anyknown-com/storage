import type { Query } from "../query";
import { columns, type SlugApp } from "./app";

const select = `select ${columns}, person_id as "personId", taken_down_at as "takenDownAt",
    (select email from person where person.id = app.person_id) as "ownerEmail"
  from app where slug = $1`;

export async function readAppBySlug(query: Query, slug: string): Promise<SlugApp | null> {
  const [app] = await query<SlugApp>(select, [slug]);

  return app ?? null;
}
