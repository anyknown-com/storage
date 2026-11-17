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

    expect(await migrate(query)).toEqual(["0001_thread", "0002_auth"]);
    expect(await migrate(query)).toEqual([]);
    expect(await query("select name from migration order by name")).toEqual([
      { name: "0001_thread" },
      { name: "0002_auth" },
    ]);
  });

  it("applies only 0002_auth on a database that has 0001_thread", async () => {
    const query = database();

    await query(
      "create table migration (name text primary key, applied_at timestamptz not null default now())",
    );

    for (const statement of migrations[0].sql.split(/;\s*$/m).filter((part) => part.trim())) {
      await query(statement);
    }

    await query("insert into migration (name) values ('0001_thread')");

    expect(await migrate(query)).toEqual(["0002_auth"]);
    expect(await migrate(query)).toEqual([]);
  });

  it("creates the Better Auth tables with their columns", async () => {
    const query = database();

    await migrate(query);

    const columns = await query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
       where table_schema = 'public' and table_name in ('user', 'session', 'account', 'verification')
       order by table_name, ordinal_position`,
    );

    const names = (table: string) =>
      columns.filter((column) => column.table_name === table).map((column) => column.column_name);

    expect(names("user")).toEqual([
      "id",
      "name",
      "email",
      "emailVerified",
      "image",
      "createdAt",
      "updatedAt",
    ]);
    expect(names("session")).toEqual([
      "id",
      "expiresAt",
      "token",
      "createdAt",
      "updatedAt",
      "ipAddress",
      "userAgent",
      "userId",
    ]);
    expect(names("account")).toEqual([
      "id",
      "accountId",
      "providerId",
      "userId",
      "accessToken",
      "refreshToken",
      "idToken",
      "accessTokenExpiresAt",
      "refreshTokenExpiresAt",
      "scope",
      "password",
      "createdAt",
      "updatedAt",
    ]);
    expect(names("verification")).toEqual([
      "id",
      "identifier",
      "value",
      "expiresAt",
      "createdAt",
      "updatedAt",
    ]);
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
