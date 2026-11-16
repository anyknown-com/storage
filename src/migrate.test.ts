import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "./migrate";
import { migrations } from "./migrations";
import type { Query } from "./query";

const dir = new URL("../migrations/", import.meta.url);
const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const row = "00000000-0000-0000-0000-0000000000a1";
const other = "00000000-0000-0000-0000-0000000000a2";

function database(): Query {
  const db = new PGlite();

  return async <Row>(sql: string, params?: unknown[]) => (await db.query<Row>(sql, params)).rows;
}

async function insertRow(query: Query, person: string, seq: number, id: string) {
  await query("insert into thread (person_id, seq, id, kind, body) values ($1, $2, $3, $4, $5)", [
    person,
    seq,
    id,
    "input",
    { text: "hi" },
  ]);
}

describe("migrate", () => {
  it("keeps src/migrations.ts equal to migrations/*.sql", async () => {
    const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).toSorted();

    const fromFiles = await Promise.all(
      files.map(async (file) => ({
        name: file.replace(/\.sql$/, ""),
        sql: await readFile(new URL(file, dir), "utf8"),
      })),
    );

    expect(migrations).toEqual(fromFiles);
  });

  it("applies every migration on an empty database, then does nothing", async () => {
    const query = database();

    expect(await migrate(query)).toEqual(["0001_thread"]);
    expect(await migrate(query)).toEqual([]);
    expect(await query("select name from migration")).toEqual([{ name: "0001_thread" }]);
  });

  it("enforces the person and thread keys", async () => {
    const query = database();

    await migrate(query);
    await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
      ann,
      "ann@example.com",
      bob,
      "bob@example.com",
    ]);
    await expect(
      query("insert into person (id, email) values ($1, $2)", [row, "ann@example.com"]),
    ).rejects.toThrow(/unique/);

    await insertRow(query, ann, 1, row);
    await expect(insertRow(query, ann, 1, other)).rejects.toThrow(/thread_pkey/);
    await expect(insertRow(query, ann, 2, row)).rejects.toThrow(/thread_person_id_id_key/);
    await insertRow(query, bob, 1, row);

    expect(await query("select count(*)::int as n from thread")).toEqual([{ n: 2 }]);
  });
});
