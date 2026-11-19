import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import type { UsageCaps, UsageOwners } from "./usage";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const annOwners: UsageOwners = { person: ann, platform: "platform" };

export const bobOwners: UsageOwners = { person: bob, platform: "platform" };

export const caps: UsageCaps = { person: 1_000_000, platform: 1_500_000 };

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  return testStore(query);
}
