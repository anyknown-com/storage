import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { appendRow } from "../thread/append-row";
import { readRows } from "../thread/read-rows";
import { applyChange } from "./apply-change";
import { applyChangeWithRow } from "./apply-change-with-row";
import { columns, type Item, type ItemChange } from "./item";

const ann = "00000000-0000-0000-0000-000000000001";
const task = "00000000-0000-0000-0000-0000000000b1";
const added = "00000000-0000-0000-0000-0000000000a1";
const doing = "00000000-0000-0000-0000-0000000000a2";
const dispatch = "00000000-0000-0000-0000-0000000000a3";
const run = "00000000-0000-0000-0000-0000000000c1";

async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return query;
}

function change(rowId: string, item: Partial<ItemChange["item"]> = {}): ItemChange {
  return {
    personId: ann,
    rowId,
    runId: run,
    op: "set",
    by: "ai",
    input: null,
    fields: ["state"],
    item: {
      id: task,
      parentId: null,
      goal: false,
      title: "List the shops",
      doneDefinition: null,
      owner: "ai",
      state: "doing",
      priority: "normal",
      startDate: null,
      dueDate: null,
      expireDate: null,
      said: [],
      rank: "a0",
      ...item,
    },
  };
}

const dispatchRow = {
  id: dispatch,
  kind: "dispatch",
  itemId: task,
  runId: run,
  model: "fake",
  body: { title: "List the shops" },
} as const;

function items(query: Query): Promise<Item[]> {
  return query<Item>(`select ${columns} from item where person_id = $1 order by seq`, [ann]);
}

async function withTask(): Promise<{ query: Query; item: Item }> {
  const query = await database();
  const { item } = await applyChange(query, { ...change(added, { state: "todo" }), op: "add" });

  return { query, item };
}

describe("applyChangeWithRow", () => {
  it.each([
    ["a string", "List the shops"],
    ["an array", ["List the shops", 1]],
  ])("stores %s next row body as it was given", async (_, body) => {
    const { query } = await withTask();

    const {
      extras: [extra],
    } = await applyChangeWithRow(query, change(doing), [{ ...dispatchRow, body }]);

    expect(extra).toMatchObject({ id: dispatch, body });
    expect((await readRows(query, ann, 0)).map((row) => row.body)).toEqual([
      expect.anything(),
      expect.anything(),
      body,
    ]);
  });

  it("stores the item change, its outline row and the next row right after it", async () => {
    const { query } = await withTask();

    const {
      row,
      item,
      extras: [extra],
    } = await applyChangeWithRow(query, change(doing), [dispatchRow]);

    expect(row).toMatchObject({ seq: 2, id: doing, kind: "outline", itemId: task, runId: run });
    expect(item).toMatchObject({ id: task, state: "doing", seq: 2 });
    expect(item.stateAt).toBeInstanceOf(Date);
    expect(extra).toMatchObject({
      personId: ann,
      seq: 3,
      id: dispatch,
      kind: "dispatch",
      itemId: task,
      runId: run,
      model: "fake",
      body: { title: "List the shops" },
    });
    expect(extra.createdAt).toBeInstanceOf(Date);
    expect(await items(query)).toEqual([item]);
    expect(await readRows(query, ann, 0)).toEqual([expect.anything(), row, extra]);
  });

  it("stores nothing when the next row has a known id of another kind", async () => {
    const { query, item } = await withTask();

    await appendRow(query, { personId: ann, id: dispatch, kind: "input", body: { text: "hi" } });

    await expect(applyChangeWithRow(query, change(doing), [dispatchRow])).rejects.toThrow(
      /thread_person_id_id_key/,
    );
    expect(await items(query)).toEqual([item]);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([added, dispatch]);
  });

  it("returns the stored rows and item when the outline row id is known", async () => {
    const { query } = await withTask();

    const stored = await applyChangeWithRow(query, change(doing), [dispatchRow]);
    const again = await applyChangeWithRow(query, change(doing, { state: "done" }), [dispatchRow]);

    expect(again).toEqual(stored);
    expect(await items(query)).toEqual([stored.item]);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2, 3]);
  });

  it("stores three next rows in order with the change, or none of them", async () => {
    const { query, item } = await withTask();

    const grants = ["mail", "web", "run"].map((kind, at) => ({
      id: `00000000-0000-0000-0000-0000000000d${at}`,
      kind: "permission" as const,
      body: { scope: task, kind, level: "never", by: "person" },
    }));

    await appendRow(query, {
      personId: ann,
      id: grants[2].id,
      kind: "input",
      body: { text: "hi" },
    });

    await expect(applyChangeWithRow(query, change(doing), grants)).rejects.toThrow(
      /thread_person_id_id_key/,
    );
    expect(await items(query)).toEqual([item]);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([added, grants[2].id]);

    const unknown = grants.map((grant, at) => ({ ...grant, id: `${grant.id.slice(0, -2)}e${at}` }));
    const stored = await applyChangeWithRow(query, change(doing), unknown);

    expect(stored.extras.map(({ seq, kind, body }) => ({ seq, kind, body }))).toEqual(
      unknown.map(({ kind, body }, at) => ({ seq: 4 + at, kind, body })),
    );
    expect(await readRows(query, ann, 0)).toEqual([
      expect.anything(),
      expect.anything(),
      stored.row,
      ...stored.extras,
    ]);

    const again = await applyChangeWithRow(query, change(doing, { state: "done" }), unknown);

    expect(again).toEqual(stored);
    expect(await items(query)).toEqual([stored.item]);
    expect(await readRows(query, ann, 0)).toHaveLength(6);
  });

  it("stores only the change for no next rows", async () => {
    const { query } = await withTask();

    const { row, item, extras } = await applyChangeWithRow(query, change(doing), []);

    expect(extras).toEqual([]);
    expect(item).toMatchObject({ id: task, state: "doing", seq: 2 });
    expect(await readRows(query, ann, 0)).toEqual([expect.anything(), row]);
  });
});
