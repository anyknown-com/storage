import type { Store } from "../store";

export async function openApp<App extends { title: string }>(
  store: Store,
  personId: string,
  app: App,
): Promise<App> {
  return { ...app, title: (await store.vault.open(personId, app.title)) as string };
}
