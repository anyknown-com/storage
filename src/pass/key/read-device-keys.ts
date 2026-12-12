import type { Query } from "../../query";
import { columns } from "./columns";
import type { StoredDeviceKey } from "./types";

const select = `select ${columns} from pass_device_key where person_id = $1 order by made_at, key_id`;

export function readDeviceKeys(query: Query, personId: string): Promise<StoredDeviceKey[]> {
  return query<StoredDeviceKey>(select, [personId]);
}
