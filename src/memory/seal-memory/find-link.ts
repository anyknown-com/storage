import { type Json, openWalk } from "../../seal";
import type { Store } from "../../store";
import type { MemoryLink } from "../memory";
import { linkPaths } from "./link-paths";

const select = "select links from memory where person_id = $1 and id = $2";

export async function findLink(
  store: Store,
  personId: string,
  memoryId: string,
  url: string,
): Promise<{ stored: Json; name: string } | null> {
  const [memory] = await store.query<{ links: Json[] }>(select, [personId, memoryId]);

  if (!memory) return null;

  const opened = (await openWalk(memory.links, linkPaths, (token) =>
    store.vault.open(personId, token),
  )) as MemoryLink[];

  const index = opened.findIndex((link) => link.url === url);

  return index === -1 ? null : { stored: memory.links[index], name: opened[index].name };
}
