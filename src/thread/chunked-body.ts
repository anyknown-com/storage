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
const chunkedBodyOf = (swapped: string) => `coalesce((
    select (thread.body - array_agg(long.key))
      || jsonb_build_object('chunks', jsonb_object_agg(long.key, long.parts))
    from (${longKeys}) as long
    where ${swapped}
    having count(*) > 0
  ), thread.body)`;

const columnsOf = (
  body: string,
) => `person_id as "personId", seq::int as seq, id, kind, item_id as "itemId",
  sub_thread_id as "subThreadId", run_id as "runId", model, ${body} as body, created_at as "createdAt"`;

export const chunkedColumns = columnsOf(chunkedBodyOf("long.parts > 1"));

// a body alone over the page bytes comes with every apart key as its count, also a key of one token
export const pagedColumns = (bytes: string) =>
  columnsOf(
    chunkedBodyOf(
      `long.parts > 1 or (long.parts > 0 and octet_length(thread.body::text) > ${bytes})`,
    ),
  );

// keeps rows in order while the running sum of their selected bodies is at most the page bytes, and always the first
export const pageOf = (rows: string, order: string, bytes: string) => `select "personId", seq, id,
    kind, "itemId", "subThreadId", "runId", model, body, "createdAt"
  from (
    select *, sum(octet_length(body::text)) over (order by ${order}) as reach,
      row_number() over (order by ${order}) as n
    from (${rows}) as rows
  ) as page
  where ${bytes} is null or reach <= ${bytes} or n = 1`;
