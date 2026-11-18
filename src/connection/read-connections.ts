import type { Query } from "../query";
import { columns, type StoredConnection } from "./connection";

const select = `select ${columns} from connection where person_id = $1 order by provider`;

export function readConnections(query: Query, personId: string): Promise<StoredConnection[]> {
  return query<StoredConnection>(select, [personId]);
}
