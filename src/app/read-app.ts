import type { Query } from "../query";
import { columns, type StoredApp } from "./app";

const select = `select ${columns} from app where person_id = $1 and id = $2 and not purge_pending`;

export async function readApp(
  query: Query,
  personId: string,
  appId: string,
): Promise<StoredApp | null> {
  const [app] = await query<StoredApp>(select, [personId, appId]);

  return app ?? null;
}
