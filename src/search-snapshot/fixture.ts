import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { readExportGate } from "./read-export-gate";
import type { NewSearchSnapshot } from "./search-snapshot";
import { stageSearchSnapshot } from "./stage-search-snapshot";

export const ann = "00000000-0000-0000-0000-000000000001";

const loopAppGrants = [
  "create role loop_app",
  "grant select on person to loop_app",
  "grant update (purge_epoch, search_epoch, importing) on person to loop_app",
  "grant select, insert, update on purge_job to loop_app",
  "grant select, insert, update, delete on pending_bytes, search_snapshot, run_checkpoint to loop_app",
];

export const keyOf = (attempt: number) => `${ann}/search/${attempt}`;

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  for (const grant of loopAppGrants) await query(grant);

  await query("set role loop_app");

  return query;
}

export async function snapshotOf(query: Query, attempt: number): Promise<NewSearchSnapshot> {
  const { searchEpoch } = await readExportGate(query, ann);

  return {
    personId: ann,
    key: keyOf(attempt),
    toSeq: attempt * 10,
    fingerprint: "f1",
    searchEpoch,
    units: 100,
    rows: 4,
    size: 300,
  };
}

export async function staged(query: Query, attempt: number): Promise<NewSearchSnapshot> {
  const snapshot = await snapshotOf(query, attempt);

  await query("insert into pending_bytes (person_id, key, bytes) values ($1, $2, 300)", [
    ann,
    snapshot.key,
  ]);
  await stageSearchSnapshot(query, snapshot);

  return snapshot;
}

export function states(query: Query): Promise<{ key: string | null; state: string }[]> {
  return query("select key, state from search_snapshot order by key nulls last");
}

export async function openPurgeJob(query: Query): Promise<string> {
  const [job] = await query<{ id: string }>(
    `insert into purge_job (person_id, id, what, target, inventory)
    values ($1, gen_random_uuid(), 'app', 'app', '{}') returning id`,
    [ann],
  );

  return job!.id;
}
