import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import { readRows } from "../thread/read-rows";
import { deliver } from "./deliver";

const ann = "00000000-0000-0000-0000-000000000001";

const key = { personId: ann, id: "mail-main" };

const first = { id: "00000000-0000-0000-0000-0000000000e1", seqs: [3, 4], more: false };

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
  await query(
    `insert into thread_subscription (person_id, id, owner, filter, delivery, cursor, lim, state)
     values ($1, $2, 'main', '{}'::jsonb, 'inject', 2, 20, 'on')`,
    [ann, key.id],
  );

  return checkedStore(query);
}

async function cursorOf({ query }: Store): Promise<number | undefined> {
  const [row] = await query<{ cursor: number }>(
    "select cursor::int as cursor from thread_subscription where person_id = $1 and id = $2",
    [ann, key.id],
  );

  return row?.cursor;
}

describe("deliver", () => {
  it("writes one delivery row and moves the cursor on a match", async () => {
    const store = await database();

    const delivered = await deliver(store, key, 2, 4, first);

    expect(delivered?.cursor).toBe(4);
    expect(delivered?.delivery).toMatchObject({
      id: first.id,
      kind: "delivery",
      seq: 1,
      body: { subscriptionId: key.id, deliveryId: first.id, seqs: [3, 4], more: false },
    });
    expect((await readRows(store, ann, 0)).map(({ id }) => id)).toEqual([first.id]);
    expect(await cursorOf(store)).toBe(4);
  });

  it("writes nothing on a stale cursor", async () => {
    const store = await database();

    await deliver(store, key, 2, 4, null);

    const stale = await deliver(store, key, 2, 9, first);

    expect(stale).toBeNull();
    expect(await readRows(store, ann, 0)).toEqual([]);
    expect(await cursorOf(store)).toBe(4);
  });

  it("stores a second write of the same delivery id once", async () => {
    const store = await database();

    await deliver(store, key, 2, 4, first);

    const again = await deliver(store, key, 4, 6, { ...first, seqs: [5, 6] });

    expect(again).toEqual({ cursor: 6, delivery: null });

    const rows = await readRows(store, ann, 0);

    expect(rows.map(({ id, seq }) => [id, seq])).toEqual([[first.id, 1]]);
    expect(rows[0]?.body).toMatchObject({ seqs: [3, 4] });
  });

  it("keeps the memory id of a trigger delivery in the body", async () => {
    const store = await database();
    const memoryId = "00000000-0000-0000-0000-0000000000f1";

    const delivered = await deliver(store, key, 2, 4, { ...first, memoryId });

    expect(delivered?.delivery?.body).toEqual({
      subscriptionId: key.id,
      deliveryId: first.id,
      seqs: [3, 4],
      more: false,
      memoryId,
    });
  });

  it("moves only the cursor on a non-match", async () => {
    const store = await database();

    const moved = await deliver(store, key, 2, 7, null);

    expect(moved).toEqual({ cursor: 7, delivery: null });
    expect(await readRows(store, ann, 0)).toEqual([]);
  });
});
