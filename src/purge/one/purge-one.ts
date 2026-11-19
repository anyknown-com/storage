import type { Query } from "../../query";
import type { PurgeWhat } from "../job/purge-job";
import { appRows } from "./app-rows";
import { fileRows } from "./file-rows";
import { memoryRows } from "./memory-rows";
import { signalRows } from "./signal-rows";

export type PurgeOneWhat = Exclude<PurgeWhat, "account">;

const statements: Record<PurgeOneWhat, string> = {
  file: fileRows,
  memory: memoryRows,
  signal: signalRows,
  app: appRows,
};

export async function purgeOne(
  query: Query,
  personId: string,
  what: PurgeOneWhat,
  id: string,
): Promise<void> {
  await query(statements[what], [personId, id]);
}
