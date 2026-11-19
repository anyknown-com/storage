import { type Json, openWalk } from "../../seal";
import type { Store } from "../../store";
import type { MemoryLink, StoredMemory } from "../memory";
import { linkPaths } from "./link-paths";

type Sealed = Pick<StoredMemory, "title" | "when" | "body" | "links">;

export async function openMemory<Memory extends Sealed>(
  { vault }: Store,
  personId: string,
  memory: Memory,
): Promise<Memory> {
  const open = (token: string) => vault.open(personId, token);

  return {
    ...memory,
    title: (await open(memory.title)) as string,
    when: (await open(memory.when as string)) as string | null,
    body: (await open(memory.body)) as string,
    links: (await openWalk(memory.links as Json, linkPaths, open)) as MemoryLink[],
  };
}
