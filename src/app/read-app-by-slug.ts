import type { Store } from "../store";
import { type SlugApp, slugAppSelect } from "./app";
import { openApp } from "./open-app";

const select = `${slugAppSelect} where slug = $1 and not purge_pending`;

export async function readAppBySlug(store: Store, slug: string): Promise<SlugApp | null> {
  const [app] = await store.query<SlugApp>(select, [slug]);

  return app ? openApp(store, app.personId, app) : null;
}
