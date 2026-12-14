import type { Query } from "../query";
import type { Store } from "../store";

export const profileLimit = 16;

const lock = "select id from person where id = $1 and deleting_at is null for no key update";

const owned = `select count(*)::int as count, coalesce(bool_or(id = $2), false) as paired
  from browser_saved_profile where person_id = $1`;

async function pair(query: Query, personId: string, profile: string) {
  const [person] = await query(lock, [personId]);

  if (!person) return null;

  const [owner] = await query<{ count: number; paired: boolean }>(owned, [personId, profile]);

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
