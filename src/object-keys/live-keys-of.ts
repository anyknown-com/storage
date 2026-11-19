import type { Query } from "../query";
import { uuid } from "./constants";
import { keyPlaces } from "./key-places";

const idAt = (n: number) => `case when part[${n}] ~ '^${uuid}$' then part[${n}]::uuid end`;

const select = `with k as materialized (
    select key, part, ${idAt(1)} as first_id, ${idAt(2)} as second_id
    from unnest($1::text[]) as u(key), string_to_array(key, '/') as s(part)
  )
  ${Object.values(keyPlaces)
    .map(({ names }) => `select key from k where ${names}`)
    .join("\n  union ")}`;

export async function liveKeysOf(query: Query, keys: string[]): Promise<string[]> {
  const rows = await query<{ key: string }>(select, [keys]);

  return rows.map(({ key }) => key);
}
