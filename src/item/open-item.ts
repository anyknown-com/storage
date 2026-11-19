import type { Store } from "../store";
import type { Item, ItemOrigin } from "./item";

export async function openItem<Stored extends Item>(
  store: Store,
  personId: string,
  item: Stored,
): Promise<Stored> {
  const open = (token: unknown) =>
    token === null ? null : store.vault.open(personId, token as string);

  const [title, doneDefinition, origin] = await Promise.all([
    open(item.title),
    open(item.doneDefinition),
    open(item.origin),
  ]);

  return {
    ...item,
    title: title as string,
    doneDefinition: doneDefinition as string | null,
    origin: origin as ItemOrigin | null,
  };
}
