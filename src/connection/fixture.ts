import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { ConnectionRow } from "./connection";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const stale = "00000000-0000-0000-0000-0000000000ff";

export const keyRow = {
  personId: ann,
  provider: "claude",
  method: "key",
  secret: new Uint8Array([1, 2, 3]),
  iv: new Uint8Array(12).fill(7),
  keyId: "k1",
  hint: "sk-ant-••••4f2a",
  state: "ok",
  models: [{ id: "claude-opus-5-5", label: "Opus 5.5", owner: null, thinking: ["low", "high"] }],
  checkedAt: new Date("2026-11-18T10:20:00Z"),
} satisfies ConnectionRow;

export async function database(): Promise<Store> {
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

  return testStore(query);
}
