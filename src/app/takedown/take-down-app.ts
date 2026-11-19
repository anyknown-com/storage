import type { Query } from "../../query";
import type { TakenDownApp } from "./types";

const statement = `update app
  set taken_down_at = coalesce(taken_down_at, now()),
    taken_down_reason = coalesce(taken_down_reason, $2)
  where slug = $1
  returning id, person_id as "personId", title, taken_down_at as "takenDownAt"`;

export async function takeDownApp(
  query: Query,
  slug: string,
  reason: string,
): Promise<TakenDownApp | null> {
  const [app] = await query<TakenDownApp>(statement, [slug, reason]);

  return app ?? null;
}
