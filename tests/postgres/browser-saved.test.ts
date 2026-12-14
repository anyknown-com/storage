import { expect, it } from "vitest";
import {
  applyBrowserSavedOp,
  createBrowserSavedProfile,
  type BrowserSavedOp,
} from "../../src/browser-saved";
import { migrate } from "../../src/migrate";
import { gate } from "../../src/purge/person/gate";
import type { Query } from "../../src/query";
import { testStore } from "../../src/seal/test-store";
import { startCluster } from "./cluster";

it("serializes matching concurrent bookmark operations and returns a single durable revision", async () => {
  const cluster = startCluster();
  const first = await cluster.connect();
  const second = await cluster.connect();
  const person = crypto.randomUUID();
  const profile = crypto.randomUUID();

  const op: BrowserSavedOp = {
    profile,
    opId: crypto.randomUUID(),
    itemId: crypto.randomUUID(),
    baseRev: 0,
    knownRev: 0,
    requestDigest: "f".repeat(64),
    change: {
      type: "create",
      kind: "pin",
      parent: null,
      rank: 1,
      payload: { title: "Pinned", url: "https://example.org/" },
    },
  };

  try {
    await migrate(first.query);
    await first.query("insert into person (id, email) values ($1,'a@example.invalid')", [person]);

    const store = await testStore(first.query);

    await createBrowserSavedProfile(store, person, profile);
    const locked = gate();
    const release = gate();
    const [{ pid }] = await second.query<{ pid: number }>("select pg_backend_pid() as pid");

    const holding: Query = async <Row>(sql: string, params?: unknown[]) => {
      const rows = await first.query<Row>(sql, params);

      if (sql.includes("from browser_saved_op")) {
        locked.open();
        await release.passed;
      }

      return rows;
    };

    const initial = applyBrowserSavedOp({ ...store, query: holding }, person, op);

    await Promise.race([locked.passed, initial]);
    const replay = applyBrowserSavedOp({ ...store, query: second.query }, person, op);
    const results = Promise.allSettled([initial, replay]);

    try {
      await expect
        .poll(
          async () => {
            const [{ blocked }] = await first.query<{ blocked: boolean }>(
              "select pg_backend_pid() = any(pg_blocking_pids($1)) as blocked",
              [pid],
            );

            return blocked;
          },
          { timeout: 4000 },
        )
        .toBe(true);
    } finally {
      release.open();
      await results;
    }

    const receipt = await initial;

    expect(receipt).toMatchObject({ rev: 1, result: "applied" });
    expect(await replay).toEqual(receipt);
    expect(await first.query("select rev::int as rev from browser_saved_op")).toEqual([{ rev: 1 }]);
  } finally {
    await Promise.all([first.close(), second.close()]);
    cluster.close();
  }
});
