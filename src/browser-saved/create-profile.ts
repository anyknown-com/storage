import type { Store } from "../store";

export async function createBrowserSavedProfile(
  { query }: Store,
  personId: string,
  profile: string,
): Promise<boolean> {
  const owners = await query(
    `with owner as (
      select id from person where id = $1 and deleting_at is null for share
    ), made as (
      insert into browser_saved_profile(person_id, id)
      select id,$2 from owner on conflict (person_id,id) do nothing
    ) select id from owner`,
    [personId, profile],
  );

  return owners.length === 1;
}
