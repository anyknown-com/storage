import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { NewSubThread } from "./sub-thread";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const research = "00000000-0000-0000-0000-0000000000c1";

export const researchRow: NewSubThread = { personId: ann, id: research, title: "Research trip" };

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
