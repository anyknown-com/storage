import { describe, expect, it } from "vitest";
import { createApp } from "../../app/create-app";
import { intend, newApp } from "../../app/fixture";
import { markLost } from "../../file/mark-lost";
import { markLostReported } from "../../file/mark-lost-reported";
import type { Query } from "../../query";
import { testStore } from "../../seal/test-store";
import { readSettings } from "../../setting/read-settings";
import { writeSetting } from "../../setting/write-setting";
import { abConnections, abDatabase, ann, bob, remaining } from "./fixture";
import { purgePerson } from "./purge-person";
import { gate } from "./gate";
import { purgeStatement } from "./purge-statement";
import { UnreportedLossError } from "./unreported-loss-error";

const file = "00000000-0000-0000-0000-0000000000f1";
const key = `${ann}/${file}/attempt-1`;

const appRow = () => ({ id: crypto.randomUUID(), runId: null, model: null });

async function storeAnnFile(query: Query) {
  await query(
    `insert into file (person_id, id, name, key, media_type, size)
    values ($1, $2, 'a.txt', $3, 'text/plain', 1)`,
    [ann, file, key],
  );
}

describe("purgePerson", () => {
  it("deletes Ann with her comment and viewer entry on Bob's app, keeps Bob's app whole, and can run again", async () => {
    const query = await abDatabase();

    await purgePerson(query, ann);
    await purgePerson(query, ann);

    expect(await remaining(query)).toEqual({
      person: [bob],
      file: [],
      thread: [bob],
      item: [],
      app: ["bob-app"],
      app_version: ["bob v1", "bob v2"],
      app_comment: ["bob on bob"],
      app_viewer: ["cy@example.com"],
      app_receipt: [bob],
      app_slug_hold: ["ann-app", "bob-old"],
      user: ["user-bob"],
      session: ["token-bob"],
      account: [],
      verification: ["one-time-token:ott-bob", "sign-in-otp-bob@example.com"],
      usage: [bob, "platform"],
      purge_job: ["account"],
      pass_item: [bob],
      pass_value: [],
      pass_use: [],
      pass_grant: [],
    });
  });

  it("deletes Ann's saved profiles, items and receipts and keeps Bob's", async () => {
    const query = await abDatabase();
    const profile = crypto.randomUUID();
    const folder = crypto.randomUUID();

    for (const person of [ann, bob]) {
      await query("insert into browser_saved_profile (person_id, id, rev) values ($1, $2, 2)", [
        person,
        profile,
      ]);
      await query(
        `insert into browser_saved_item (person_id, profile_id, id, kind, parent_id, rank, rev, payload)
        values ($1, $2, $3, 'folder', null, 0, 1, 'sealed'),
          ($1, $2, gen_random_uuid(), 'bookmark', $3, 0, 2, 'sealed')`,
        [person, profile, folder],
      );
      await query(
        `insert into browser_saved_op (person_id, profile_id, op_id, request_digest, rev, result)
        values ($1, $2, gen_random_uuid(), 'sealed', 2, 'applied')`,
        [person, profile],
      );
    }

    await purgePerson(query, ann);

    for (const table of ["browser_saved_profile", "browser_saved_item", "browser_saved_op"]) {
      expect(await query(`select distinct person_id from ${table}`)).toEqual([{ person_id: bob }]);
    }
  });

  it("holds Ann's slug against Bob until the hold ends", async () => {
    const query = await abDatabase();
    const store = await testStore(query);
    const bobCopy = newApp({ personId: bob, slug: "ann-app", itemId: null });

    await intend(query, "a", bob);
    await purgePerson(query, ann);

    expect(await createApp(store, bobCopy, appRow())).toBeNull();

    await query("update app_slug_hold set held_until = now() - interval '1 second'");

    expect(await createApp(store, bobCopy, appRow())).not.toBeNull();
  });

  it("deletes Ann's view settings and keeps them out of Bob's readSettings", async () => {
    const query = await abDatabase();
    const store = await testStore(query);
    const view = { turns: ["a"] };

    for (const name of ["view:memory", "view:main", "view:ledger", "language"]) {
      await writeSetting(store, { personId: ann, name, base: 0, value: view });
      await writeSetting(store, { personId: bob, name, base: 0, value: view });
    }

    await purgePerson(query, ann);

    expect(await query("select name from setting where person_id = $1", [ann])).toEqual([]);
    expect(await readSettings(store, bob)).toEqual({ language: { version: 1, value: view } });
  });

  it("leaves every row while a loss report is not acknowledged, and removes them after", async () => {
    const query = await abDatabase();

    await storeAnnFile(query);
    await markLost(query, ann, file, key);

    const before = await remaining(query);

    await expect(purgePerson(query, ann)).rejects.toThrow(UnreportedLossError);
    expect(await remaining(query)).toEqual(before);

    await markLostReported(query, ann, file);
    await purgePerson(query, ann);

    expect(await remaining(query)).toMatchObject({ person: [bob], file: [], pass_item: [bob] });
  });

  it("waits for a markLost that holds the lock and then leaves every row", async () => {
    const connect = await abConnections();
    const query = connect();
    const locked = gate();
    const released = gate();

    await storeAnnFile(query);

    const before = await remaining(query);

    const holding: Query = async <Row>(sql: string, params?: unknown[]) => {
      const rows = await query<Row>(sql, params);

      if (sql.includes("for update")) {
        locked.open();
        await released.passed;
      }

      return rows;
    };

    const marking = markLost(holding, ann, file, key);

    await locked.passed;

    const purging = purgePerson(connect(), ann).catch((error: unknown) => error);

    released.open();

    expect(await marking).toBe(true);
    expect(await purging).toBeInstanceOf(UnreportedLossError);
    expect(await remaining(query)).toEqual(before);

    await markLostReported(query, ann, file);
    await purgePerson(query, ann);

    expect(await remaining(query)).toMatchObject({ person: [bob], file: [] });
  });

  it("leaves the Pass tables to the cascade from person", () => {
    expect(purgeStatement().sql).not.toMatch(/pass_/);
  });
});
