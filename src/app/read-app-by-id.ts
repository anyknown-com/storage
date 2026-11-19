import type { Query } from "../query";
import { type SlugApp, slugAppSelect } from "./app";

export async function readAppById(query: Query, appId: string): Promise<SlugApp | null> {
  const [app] = await query<SlugApp>(`${slugAppSelect} where id = $1`, [appId]);

  return app ?? null;
}
