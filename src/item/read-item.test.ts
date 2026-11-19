import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import { applyChange } from "./apply-change";
import type { ItemChange } from "./item";
import { readItem } from "./read-item";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const house = "00000000-0000-0000-0000-0000000000b1";

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  onTestFinished(() => expectSealed(query, "item"));

  return checkedStore(query);
}

function change(personId: string, itemId: string): ItemChange {
  return {
    personId,
    rowId: crypto.randomUUID(),
    op: "add",
    by: "ai",
    input: null,
    fields: [],
    item: {
      id: itemId,
      parentId: null,
      goal: true,
      title: "Move house",
      doneDefinition: null,
      owner: "ai",
      state: "done",
      priority: "normal",
      startDate: null,
      dueDate: null,
      expireDate: null,
      said: [],
      rank: "a0",
    },
  };
}

describe("readItem", () => {
  it("returns the item of the person in any state and age, else null", async () => {
    const store = await database();

    const { item } = await applyChange(store, change(ann, house));

    await store.query("update item set state_at = now() - interval '30 days' where id = $1", [
      house,
    ]);

    expect(await readItem(store, ann, house)).toEqual({
      ...item,
      stateAt: expect.any(Date),
    });
    expect(await readItem(store, bob, house)).toBeNull();
  });
});
