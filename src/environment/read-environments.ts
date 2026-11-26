import type { Store } from "../store";
import { columns, type StoredEnvironment } from "./environment";

const select = `select ${columns} from environment where person_id = $1 order by scope`;

export function readEnvironments({ query }: Store, personId: string): Promise<StoredEnvironment[]> {
  return query<StoredEnvironment>(select, [personId]);
}
