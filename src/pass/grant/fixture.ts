import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { expectSealed } from "../../seal/expect-sealed";
import { testStore } from "../../seal/test-store";
import type { Store } from "../../store";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000e1";

export const item = "00000000-0000-0000-0000-0000000000d1";

export async function passDatabase(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  await query(
    `insert into person (id, email) values ($1, 'ann@example.com'), ($2, 'bob@example.com')`,
    [ann, bob],
  );

  await query(
    `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
    values ($1, $3, 1, 'k1', '\\x00', '\\x01', '\\x01'), ($2, $3, 1, 'k1', '\\x00', '\\x02', '\\x01')`,
    [ann, bob, item],
  );

  onTestFinished(async () => {
    await expectSealed(query, "pass_grant");
    await expectSealed(query, "pass_use");
  });

  return testStore(query);
}
