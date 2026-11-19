import type { Store } from "../store";
import { type SlugApp, slugAppSelect } from "./app";
import { openApp } from "./open-app";

const select = `${slugAppSelect} where id = $1 and not purge_pending`;

export async function readAppById(store: Store, appId: string): Promise<SlugApp | null> {
  const [app] = await store.query<SlugApp>(select, [appId]);

  return app ? openApp(store, app.personId, app) : null;
}
