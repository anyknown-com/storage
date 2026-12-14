import type { Query } from "../query";
import type { Store } from "../store";

export const profileLimit = 16;

const owned = `select count(s.id)::int as count, coalesce(bool_or(s.id = $2), false) as paired
  from (select id from person where id = $1 and deleting_at is null for no key update) p
  left join browser_saved_profile s on s.person_id = p.id
  group by p.id`;

async function pair(query: Query, personId: string, profile: string) {
  const [owner] = await query<{ count: number; paired: boolean }>(owned, [personId, profile]);

  if (!owner) return null;
  if (owner.paired) return "paired";
  if (owner.count >= profileLimit) return "full";

  await query("insert into browser_saved_profile(person_id, id) values ($1,$2)", [
    personId,
    profile,
  ]);

  return "paired";
}

export async function createBrowserSavedProfile(
  { query }: Store,
  personId: string,
  profile: string,
): Promise<"paired" | "full" | null> {
  await query("begin");

  try {
    const result = await pair(query, personId, profile);

    await query("commit");

    return result;
  } catch (error) {
    await query("rollback");

    throw error;
  }
}
