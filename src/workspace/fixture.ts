import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { WorkspaceRow } from "./workspace";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export const stale = "00000000-0000-0000-0000-0000000000ff";

export const emptyRow: WorkspaceRow = {
  personId: ann,
  scope: goal,
  backup: null,
  repo: null,
  baseRef: null,
  baseSha: null,
};

export const openedRow: WorkspaceRow = {
  ...emptyRow,
  backup: { id: "bk-2", dir: "/workspace", localBucket: false },
  repo: "anyknown-com/loop",
  baseRef: "main",
  baseSha: "9f2c1e0",
};

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return testStore(query);
}
