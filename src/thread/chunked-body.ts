import { sealInventory } from "../seal";

const apart = sealInventory.thread.body.apart;

export type ChunkKey = {
  [kind in keyof typeof apart]: keyof (typeof apart)[kind];
}[keyof typeof apart];

const keyKinds = Object.entries(apart).flatMap(([kind, keys]) =>
  Object.keys(keys).map((key) => `('${key}', '${kind}')`),
);

const longKeys = `select apart.key, case when jsonb_typeof(thread.body -> apart.key) = 'array'
      then jsonb_array_length(thread.body -> apart.key) end as parts
    from (values ${keyKinds.join(", ")}) as apart(key, kind)
    where apart.kind = thread.kind`;

// a key whose value is more than one token comes as its count in chunks, so pg never sends the tokens
const chunkedBody = `coalesce((
    select (thread.body - array_agg(long.key))
      || jsonb_build_object('chunks', jsonb_object_agg(long.key, long.parts))
    from (${longKeys}) as long
    where long.parts > 1
    having count(*) > 0
  ), thread.body)`;

export const chunkedColumns = `person_id as "personId", seq::int as seq, id, kind, item_id as "itemId",
  run_id as "runId", model, ${chunkedBody} as body, created_at as "createdAt"`;
