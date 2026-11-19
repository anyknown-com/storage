import type { Store } from "../store";
import { lostSeqRace } from "../thread/lost-seq-race";
import { openRow } from "../thread/open-row";
import type { ThreadRow } from "../thread/row";
import type { AppWrite, JsonApp } from "./app";
import { openApp } from "./open-app";

type Written = ThreadRow & { app: JsonApp };

export async function writeApp(
  store: Store,
  personId: string,
  statement: string,
  params: unknown[],
): Promise<AppWrite | null> {
  const [written] = await store.query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { app, ...row } = written;
  const opened = await openApp(store, personId, app);

  return {
    app: { ...opened, createdAt: new Date(app.createdAt), updatedAt: new Date(app.updatedAt) },
    row: await openRow(store, personId, row),
  };
}
