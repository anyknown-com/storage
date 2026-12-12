import type { Query } from "../../query";
import { columns } from "./columns";
import type { StoredDeviceKey } from "./types";

const select = `select ${columns} from pass_device_key where person_id = $1 and key_id = $2`;

export async function readDeviceKey(
  query: Query,
  personId: string,
  keyId: string,
): Promise<StoredDeviceKey | null> {
  const [row] = await query<StoredDeviceKey>(select, [personId, keyId]);

  return row ?? null;
}
