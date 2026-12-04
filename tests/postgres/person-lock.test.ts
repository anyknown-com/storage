import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { markLost } from "../../src/file/mark-lost";
import { markLostReported } from "../../src/file/mark-lost-reported";
import { migrate } from "../../src/migrate";
import { withPersonLock } from "../../src/purge/lock/with-person-lock";
import { gate } from "../../src/purge/person/gate";
import { purgePerson } from "../../src/purge/person/purge-person";
import { UnreportedLossError } from "../../src/purge/person/unreported-loss-error";
import type { Query } from "../../src/query";
import { startCluster } from "./cluster";

type Cluster = ReturnType<typeof startCluster>;
type Connection = Awaited<ReturnType<Cluster["connect"]>>;

let cluster: Cluster;
let holder: Connection;
let waiter: Connection;
let waiterPid: number;
let person: string;
const file = crypto.randomUUID();
const key = "attempt-1";

beforeAll(async () => {
  cluster = startCluster();
  holder = await cluster.connect();
  waiter = await cluster.connect();
  [{ pid: waiterPid }] = await waiter.query<{ pid: number }>("select pg_backend_pid() as pid");
  await migrate(holder.query);
});

afterAll(async () => {
  try {
    await Promise.all([holder?.close(), waiter?.close()]);
  } finally {
    cluster?.close();
  }
});

beforeEach(async () => {
  person = crypto.randomUUID();
  await holder.query("insert into person (id, email) values ($1, $2)", [
    person,
    `${person}@example.invalid`,
  ]);
  await holder.query(
    "insert into file (person_id, id, name, key, media_type, size) values ($1, $2, 'a.txt', $3, 'text/plain', 1)",
    [person, file, key],
  );
});

async function contend<A, B>(first: (q: Query) => Promise<A>, second: (q: Query) => Promise<B>) {
  const locked = gate();
  const release = gate();

  const holding: Query = async <Row>(sql: string, params?: unknown[]) => {
    const rows = await holder.query<Row>(sql, params);

    if (sql.includes("for update")) {
      locked.open();
      await release.passed;
    }

    return rows;
  };

  const holdingResult = first(holding);

  await Promise.race([
    locked.passed,
    holdingResult.then(() => {
      throw new Error("Operation finished before taking the person lock");
    }),
  ]);

  const results = Promise.allSettled([holdingResult, second(waiter.query)] as const);

  try {
    await expect
      .poll(
        async () => {
          const [{ blocked }] = await holder.query<{ blocked: boolean }>(
            "select pg_backend_pid() = any(pg_blocking_pids($1)) as blocked",
            [waiterPid],
          );

          return blocked;
        },
        { timeout: 5000 },
      )
      .toBe(true);
  } finally {
    release.open();
    await results;
  }

  return results;
}

const marking = (query: Query) => markLost(query, person, file, key);
const purging = (query: Query) => purgePerson(query, person);

async function expectPurged() {
  expect(await holder.query("select id from person where id = $1", [person])).toEqual([]);
  expect(await holder.query("select id from file where person_id = $1", [person])).toEqual([]);
}

it("holds the purge until a concurrent file loss is reported and acknowledged", async () => {
  const [marked, purged] = await contend(marking, purging);

  expect(marked).toEqual({ status: "fulfilled", value: true });
  expect(purged).toMatchObject({ status: "rejected", reason: expect.any(UnreportedLossError) });
  expect(await holder.query("select id from person where id = $1", [person])).toEqual([
    { id: person },
  ]);
  expect(
    await holder.query(
      "select lost_at is not null as lost, lost_reported_at is null as pending from file where person_id = $1 and id = $2",
      [person, file],
    ),
  ).toEqual([{ lost: true, pending: true }]);
  await markLostReported(holder.query, person, file);
  await purging(holder.query);
  await expectPurged();
});

it("rejects a late loss mark after a concurrent purge commits", async () => {
  const [purged, marked] = await contend(purging, marking);

  expect(purged).toEqual({ status: "fulfilled", value: undefined });
  expect(marked).toEqual({ status: "fulfilled", value: false });
  await expectPurged();
});

it("rechecks a stale missing-object observation after a concurrent repair releases the person lock", async () => {
  let missing = true;

  const repair = (query: Query) =>
    withPersonLock(query, person, async () => {
      missing = false;
    });

  const delayedMark = (query: Query) => markLost(query, person, file, key, async () => missing);

  expect(missing).toBe(true);

  const [repaired, marked] = await contend(repair, delayedMark);

  expect(repaired.status).toBe("fulfilled");
  expect(marked).toEqual({ status: "fulfilled", value: false });
  expect(
    await holder.query("select lost_at from file where person_id = $1 and id = $2", [person, file]),
  ).toEqual([{ lost_at: null }]);
});
