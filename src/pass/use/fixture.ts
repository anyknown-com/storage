import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { expectSealed } from "../../seal/expect-sealed";
import { testStore } from "../../seal/test-store";
import type { Store } from "../../store";
import type { PassUseProposal } from "./types";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000a1";

export const site = "00000000-0000-0000-0000-0000000000c1";

export const cloudflare = "00000000-0000-0000-0000-0000000000c2";

export const authUse: PassUseProposal = {
  personId: ann,
  goalId: goal,
  actionId: "00000000-0000-0000-0000-0000000000e1",
  itemId: site,
  revision: 1,
  field: "token",
  kind: "auth",
  arguments: { method: "GET", url: "https://api.example.com/me" },
};

export const provisionUse: PassUseProposal = {
  personId: ann,
  goalId: goal,
  actionId: "00000000-0000-0000-0000-0000000000e2",
  itemId: site,
  revision: 1,
  field: "token",
  kind: "provision",
  arguments: {
    operation: "cloudflare-worker-secret",
    accountId: "0123456789abcdef0123456789abcdef",
    script: "ann-worker",
    secretName: "SITE_TOKEN",
  },
  with: { itemId: cloudflare, revision: 1, field: "token" },
};

const seed: [string, unknown[]][] = [
  [
    "insert into person (id, email) values ($1, 'ann@example.com'), ($2, 'bob@example.com')",
    [ann, bob],
  ],
  [
    `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
    values ($1, $2, 1, 'k1', '\\x01', '\\x02', '\\x01'), ($1, $3, 1, 'k1', '\\x03', '\\x04', '\\x02')`,
    [ann, site, cloudflare],
  ],
  [
    `insert into pass_value (person_id, item_id, field, key_id, iv, sealed)
    values ($1, $2, 'token', 'k2', '\\x05', '\\x06'), ($1, $3, 'token', 'k2', '\\x07', '\\x08')`,
    [ann, site, cloudflare],
  ],
];

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  for (const [statement, params] of seed) await query(statement, params);

  onTestFinished(() => expectSealed(query, "pass_use"));

  return testStore(query);
}

export async function closePerson({ query }: Store, personId: string): Promise<void> {
  await query("update person set deleting_at = now() where id = $1", [personId]);
}

export async function advanceItem({ query }: Store, itemId: string): Promise<void> {
  await query("update pass_item set revision = revision + 1 where person_id = $1 and id = $2", [
    ann,
    itemId,
  ]);
}
