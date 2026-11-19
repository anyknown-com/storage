import type { Query } from "../query";
import { scrubbed } from "./file";

const statement = `update file set ${scrubbed} where person_id = $1 and id = $2`;

export async function scrubFile(query: Query, personId: string, id: string): Promise<void> {
  await query(statement, [personId, id]);
}
