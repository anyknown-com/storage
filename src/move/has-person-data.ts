import { ownershipInventory } from "../ownership/ownership-inventory";
import type { TableOwnership } from "../ownership/types";
import type { Query } from "../query";

const tables: Record<string, TableOwnership> = ownershipInventory;

const keptAtSignIn = new Set(["person", "person_key"]);

const checks = Object.entries(tables).flatMap(([table, rules]) =>
  keptAtSignIn.has(table)
    ? []
    : rules
        .filter((rule) => rule.kind === "person-id" || rule.kind === "person-cascade")
        .map((rule) => `exists (select from "${table}" where "${rule.column}"::text = $1::text)`),
);

const statement = `select ${checks.join(" or ")} as has`;

export async function hasPersonData(query: Query, personId: string): Promise<boolean> {
  const [{ has }] = await query<{ has: boolean }>(statement, [personId]);

  return has;
}
