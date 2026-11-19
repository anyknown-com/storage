import type { Store } from "../store";
import { columns, type StoredConnection } from "./connection";

const select = `select ${columns} from connection where person_id = $1 order by provider`;

export function readConnections({ query }: Store, personId: string): Promise<StoredConnection[]> {
  return query<StoredConnection>(select, [personId]);
}
