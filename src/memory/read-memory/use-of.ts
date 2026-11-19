import type { Store } from "../../store";
import { openThreadBody } from "../seal-memory";
import type { MemoryUse } from "./read-memory";

export type StoredUse = Omit<MemoryUse, "text"> & { body: unknown; bodyKind: "input" | "result" };

export async function useOf(
  store: Store,
  personId: string,
  { body, bodyKind, ...use }: StoredUse,
): Promise<MemoryUse> {
  const opened = body === null ? null : await openThreadBody(store, personId, bodyKind, body);

  const itemTitle =
    use.itemTitle === null ? null : ((await store.vault.open(personId, use.itemTitle)) as string);

  return { ...use, itemTitle, text: (opened as { text?: string } | null)?.text ?? "" };
}
