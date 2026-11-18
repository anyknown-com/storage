import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import type { ThreadRow } from "../thread/row";
import type { AppWrite, JsonApp } from "./app";

type Written = ThreadRow & { app: JsonApp };

export async function writeApp(
  query: Query,
  statement: string,
  params: unknown[],
): Promise<AppWrite | null> {
  const [written] = await query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { app, ...row } = written;

  return {
    app: { ...app, createdAt: new Date(app.createdAt), updatedAt: new Date(app.updatedAt) },
    row,
  };
}
