import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { readItems } from "../../item/read-items";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { expectSealed } from "../../seal/expect-sealed";
import { testStore } from "../../seal/test-store";
import type { Store } from "../../store";
import { readScopeTree } from "./read-scope-tree";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const trip = "00000000-0000-0000-0000-0000000000b1";
const tickets = "00000000-0000-0000-0000-0000000000b2";
const daily = "00000000-0000-0000-0000-0000000000b3";
const bus = "00000000-0000-0000-0000-0000000000b4";
const old = "00000000-0000-0000-0000-0000000000b5";
const other = "00000000-0000-0000-0000-0000000000b6";

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await testStore(query);
  const seal = (personId: string, value: string) => store.vault.seal(personId, value);

  onTestFinished(async () => {
    await expectSealed(query, "item");
    await expectSealed(query, "memory");
  });

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, 1, gen_random_uuid(), 'outline', '{}'), ($2, 1, gen_random_uuid(), 'outline', '{}')`,
    [ann, bob],
  );
  await query(
    `insert into item (person_id, id, parent_id, goal, title, owner, state, priority, rank, seq, state_at)
     values ($1, $3, null, true, $9, 'person', 'done', 'normal', 'a0', 1, now() - interval '30 days'),
       ($1, $4, $3, false, $10, 'ai', 'done', 'normal', 'a0', 1, now() - interval '30 days'),
       ($1, $5, null, true, $11, 'person', 'todo', 'normal', 'a1', 1, now()),
       ($1, $6, $5, false, $12, 'ai', 'doing', 'normal', 'a0', 1, now()),
       ($1, $7, null, true, $13, 'person', 'dropped', 'normal', 'a2', 1, now() - interval '30 days'),
       ($2, $8, null, true, $14, 'person', 'todo', 'normal', 'a0', 1, now())`,
    [
      ann,
      bob,
      trip,
      tickets,
      daily,
      bus,
      old,
      other,
      await seal(ann, "京都旅行"),
      await seal(ann, "訂車票"),
      await seal(ann, "日常"),
      await seal(ann, "看公車"),
      await seal(ann, "舊目標"),
      await seal(bob, "bob 的目標"),
    ],
  );
  await query(
    `insert into memory (person_id, id, scope_id, read, title, body, source, scope_by, read_by, state, seq)
     values ($1, gen_random_uuid(), $2, 'search', $3, $4, 'ai', 'ai', 'ai', 'live', 1)`,
    [ann, tickets, await seal(ann, "車票訂在 JR 西日本"), await seal(ann, "")],
  );

  return store;
}

describe("readScopeTree", () => {
  it("returns a closed goal and its child with a memory, which readItems leaves out", async () => {
    const store = await database();

    const tree = await readScopeTree(store, ann, null);

    expect(tree).toContainEqual({
      id: trip,
      parentId: null,
      title: "京都旅行",
      state: "done",
      goal: true,
    });
    expect(tree).toContainEqual({
      id: tickets,
      parentId: trip,
      title: "訂車票",
      state: "done",
      goal: false,
    });
    expect((await readItems(store, ann)).map(({ id }) => id)).toEqual([daily, bus]);
  });

  it("returns an open goal with no memory and its open child", async () => {
    const store = await database();

    const tree = await readScopeTree(store, ann, null);

    expect(tree).toContainEqual({
      id: daily,
      parentId: null,
      title: "日常",
      state: "todo",
      goal: true,
    });
    expect(tree).toContainEqual({
      id: bus,
      parentId: daily,
      title: "看公車",
      state: "doing",
      goal: false,
    });
  });

  it("leaves out a closed item with no memory on it or below it unless it is given", async () => {
    const store = await database();

    expect((await readScopeTree(store, ann, null)).map(({ id }) => id)).toEqual([
      trip,
      tickets,
      daily,
      bus,
    ]);
    expect((await readScopeTree(store, ann, old)).map(({ id }) => id)).toContain(old);
  });
});
