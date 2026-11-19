import type { Query } from "../query";
import { type SlugApp, slugAppSelect } from "./app";

const select = `${slugAppSelect} where id = $1 and not purge_pending`;

export async function readAppById(query: Query, appId: string): Promise<SlugApp | null> {
  const [app] = await query<SlugApp>(select, [appId]);

  return app ?? null;
}
