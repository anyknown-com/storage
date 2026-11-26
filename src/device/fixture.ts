import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { DeviceRow } from "./device";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export const macRow: DeviceRow = {
  personId: ann,
  name: "MacBook Pro",
  platform: "mac",
  exec: false,
  secretHash: "hash-of-secret",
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
