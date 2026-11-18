import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { readItems } from "../../item/read-items";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import { readScopeTree } from "./read-scope-tree";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const trip = "00000000-0000-0000-0000-0000000000b1";
const tickets = "00000000-0000-0000-0000-0000000000b2";
const daily = "00000000-0000-0000-0000-0000000000b3";
const bus = "00000000-0000-0000-0000-0000000000b4";
const old = "00000000-0000-0000-0000-0000000000b5";
const other = "00000000-0000-0000-0000-0000000000b6";

async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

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
     values ($1, $3, null, true, '京都旅行', 'person', 'done', 'normal', 'a0', 1, now() - interval '30 days'),
       ($1, $4, $3, false, '訂車票', 'ai', 'done', 'normal', 'a0', 1, now() - interval '30 days'),
       ($1, $5, null, true, '日常', 'person', 'todo', 'normal', 'a1', 1, now()),
       ($1, $6, $5, false, '看公車', 'ai', 'doing', 'normal', 'a0', 1, now()),
       ($1, $7, null, true, '舊目標', 'person', 'dropped', 'normal', 'a2', 1, now() - interval '30 days'),
       ($2, $8, null, true, 'bob 的目標', 'person', 'todo', 'normal', 'a0', 1, now())`,
    [ann, bob, trip, tickets, daily, bus, old, other],
  );
  await query(
    `insert into memory (person_id, id, scope_id, read, title, source, scope_by, read_by, state, seq)
     values ($1, gen_random_uuid(), $2, 'search', '車票訂在 JR 西日本', 'ai', 'ai', 'ai', 'live', 1)`,
    [ann, tickets],
  );

  return query;
}

describe("readScopeTree", () => {
  it("returns a closed goal and its child with a memory, which readItems leaves out", async () => {
    const query = await database();

    const tree = await readScopeTree(query, ann, null);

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
    expect((await readItems(query, ann)).map(({ id }) => id)).toEqual([daily, bus]);
  });

  it("returns an open goal with no memory and its open child", async () => {
    const query = await database();

    const tree = await readScopeTree(query, ann, null);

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
    const query = await database();

    expect((await readScopeTree(query, ann, null)).map(({ id }) => id)).toEqual([
      trip,
      tickets,
      daily,
      bus,
    ]);
    expect((await readScopeTree(query, ann, old)).map(({ id }) => id)).toContain(old);
  });
});
