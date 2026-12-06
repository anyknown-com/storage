import type { Store } from "../store";
import type { StoredSubThread } from "./sub-thread";

export async function openSubThread(
  { vault }: Store,
  personId: string,
  stored: StoredSubThread,
): Promise<StoredSubThread> {
  return { ...stored, title: (await vault.open(personId, stored.title)) as string };
}
