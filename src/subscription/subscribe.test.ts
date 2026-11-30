import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import { deliver } from "./deliver";
import { readLiveSubscriptions } from "./read-live-subscriptions";
import { readSubscriptions } from "./read-subscriptions";
import { subscribe } from "./subscribe";
import type { NewSubscription } from "./subscription";
import { unsubscribe } from "./unsubscribe";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

const mail: NewSubscription = {
  personId: ann,
  id: "mail-main",
  owner: "main",
  filter: { sources: ["mail"], attributes: { from: "a@b.c" }, topic: "invoice" },
  delivery: "inject",
  limit: 20,
};

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email, seq_floor) values ($1, $2, 5), ($3, $4, 0)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return checkedStore(query);
}

describe("subscribe", () => {
  it("starts the cursor at seq_floor and reads the filter back", async () => {
    const store = await database();

    const stored = await subscribe(store, mail);

    expect(stored).toMatchObject({ id: mail.id, filter: mail.filter, cursor: 5, state: "on" });
    expect(await readSubscriptions(store, ann, "main")).toEqual([stored]);
  });

  it("reads the live subscriptions of every owner of one person", async () => {
    const store = await database();
    const main = await subscribe(store, mail);
    const item = await subscribe(store, { ...mail, id: "mail-item", owner: "item-1" });

    await subscribe(store, { ...mail, id: "gone", owner: "item-2" });
    await unsubscribe(store, { personId: ann, id: "gone" });
    await subscribe(store, { ...mail, personId: bob, id: "bob" });

    expect(await readLiveSubscriptions(store, ann)).toEqual([main, item]);
  });

  it("seals the filter at rest", async () => {
    const store = await database();

    await subscribe(store, mail);

    const [row] = await store.query<{ filter: unknown }>(
      "select filter from thread_subscription where person_id = $1",
      [ann],
    );

    expect(JSON.stringify(row?.filter)).not.toContain("invoice");
  });

  it("removes a stopped subscription from the read", async () => {
    const store = await database();

    await subscribe(store, mail);

    expect(await unsubscribe(store, { personId: ann, id: mail.id })).toBe(true);
    expect(await readSubscriptions(store, ann, "main")).toEqual([]);
    expect(await unsubscribe(store, { personId: ann, id: mail.id })).toBe(false);
    expect(await deliver(store, { personId: ann, id: mail.id }, 5, 7, null)).toBeNull();
  });

  it("reads only the person's own subscriptions of that owner", async () => {
    const store = await database();

    await subscribe(store, mail);
    await subscribe(store, { ...mail, personId: bob, id: "bob-main" });
    await subscribe(store, { ...mail, id: "item-talk", owner: "item-1" });

    expect((await readSubscriptions(store, ann, "main")).map(({ id }) => id)).toEqual([mail.id]);
    expect((await readSubscriptions(store, bob, "main")).map(({ id }) => id)).toEqual(["bob-main"]);
  });

  it("reads the cursor a delivery moved", async () => {
    const store = await database();

    await subscribe(store, mail);
    await deliver(store, { personId: ann, id: mail.id }, 5, 9, null);

    const [read] = await readSubscriptions(store, ann, "main");

    expect(read?.cursor).toBe(9);
  });
});
