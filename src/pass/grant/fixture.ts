import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import type { PassGrantKey } from "./types";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000e1";

export const item = "00000000-0000-0000-0000-0000000000d1";

export const key = (change: Partial<PassGrantKey> = {}): PassGrantKey => ({
  personId: ann,
  goalId: goal,
  itemId: item,
  revision: 1,
  field: "password",
  kind: "auth",
  recipient: { method: "GET", url: "https://api.example.com/me?a=1" },
  ...change,
});

export async function passDatabase(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query(
    `insert into person (id, email) values ($1, 'ann@example.com'), ($2, 'bob@example.com')`,
    [ann, bob],
  );
  await query(
    `insert into pass_item (person_id, id, revision, key_id, iv, card)
    values ($1, $3, 1, 'k1', '\\x00', '\\x01'), ($2, $3, 1, 'k1', '\\x00', '\\x02')`,
    [ann, bob, item],
  );

  return query;
}
