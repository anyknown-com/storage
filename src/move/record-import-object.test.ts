import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { adoptPerson } from "./adopt-person";
import { NotImportingError } from "./errors";
import { exportPerson, movedCounts } from "./export-rows";
import { finishImport } from "./import-rows";
import { recordImportObject } from "./record-import-object";

const local = "0c9a3f6e-2d41-4b8a-9e57-6a1b3c2d4e5f";
const signedUp = "00000000-0000-0000-0000-0000000000c1";

const tally = `select key, bytes::int as bytes from import_object where person_id = $1 order by key`;

async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  return query;
}

async function importing(objectBudget?: number): Promise<Query> {
  const from = await database();
  const to = await database();

  await from(`insert into person (id, email) values ($1, 'local@anyknown.invalid')`, [local]);
  await to(`insert into person (id, email) values ($1, 'ann@example.com')`, [signedUp]);

  const person = { ...(await exportPerson(from, local)), import_budget: 1e12 };

  await adoptPerson(to, { signedIn: signedUp, person, keys: [], objectBudget });

  return to;
}

describe("import object budget", () => {
  it("counts each key once and takes the bytes of a key sent again", async () => {
    const query = await importing(100);

    expect(await recordImportObject(query, local, `${local}/a`, 40)).toBe(true);
    expect(await recordImportObject(query, local, `${local}/a`, 60)).toBe(true);
    expect(await recordImportObject(query, local, `${local}/b`, 40)).toBe(true);
    expect(await query(tally, [local])).toEqual([
      { key: `${local}/a`, bytes: 60 },
      { key: `${local}/b`, bytes: 40 },
    ]);
  });

  it("refuses an object that takes the move over its budget, not the budget in the person row", async () => {
    const query = await importing(100);

    expect(await recordImportObject(query, local, `${local}/a`, 60)).toBe(true);
    expect(await recordImportObject(query, local, `${local}/b`, 41)).toBe(false);
    expect(await query(tally, [local])).toEqual([{ key: `${local}/a`, bytes: 60 }]);
  });

  it("refuses every object of a move begun without a budget", async () => {
    const query = await importing();

    expect(await recordImportObject(query, local, `${local}/a`, 1)).toBe(false);
  });

  it("clears the tally and the budget when the move finishes, and a repeated finish still succeeds", async () => {
    const query = await importing(100);
    const counts = await movedCounts(query, local);

    await recordImportObject(query, local, `${local}/a`, 60);

    const finished = await finishImport(query, local, counts);

    expect(finished).toMatchObject({ done: true, missing: [] });
    expect(await query(tally, [local])).toEqual([]);
    expect(await query(`select import_budget from person where id = $1`, [local])).toEqual([
      { import_budget: null },
    ]);
    expect(await finishImport(query, local, counts)).toEqual(finished);
    await expect(recordImportObject(query, local, `${local}/a`, 1)).rejects.toThrow(
      NotImportingError,
    );
  });
});
