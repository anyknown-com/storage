import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { NewNote } from "./note";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const trip = "00000000-0000-0000-0000-0000000000d1";

export const tripRow: NewNote = {
  personId: ann,
  id: trip,
  title: "Kyoto trip",
  body: "# Plan\n- [ ] Book the hotel",
  tag: "travel",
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
