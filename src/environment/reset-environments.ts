import type { Store } from "../store";
import { cloud, columns, type StoredEnvironment } from "./environment";

const update = `update environment
  set target = '${cloud}', version = version + 1, updated_at = now()
  where person_id = $1 and target = $2
  returning ${columns}`;

export function resetEnvironments(
  { query }: Store,
  personId: string,
  deviceId: string,
): Promise<StoredEnvironment[]> {
  return query<StoredEnvironment>(update, [personId, deviceId]);
}
