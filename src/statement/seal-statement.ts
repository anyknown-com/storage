import type { Json } from "../seal";
import type { Store } from "../store";
import type { NewStatement } from "./statement";

export async function sealStatement(
  { vault }: Store,
  personId: string,
  { text, reading, patterns }: NewStatement,
): Promise<string[]> {
  return [
    await vault.seal(personId, text),
    JSON.stringify(reading),
    JSON.stringify(await vault.seal(personId, patterns as Json)),
  ];
}
