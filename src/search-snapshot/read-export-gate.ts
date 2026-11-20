import type { Query } from "../query";
import type { ExportGate } from "./search-snapshot";

const select = `select purge_epoch::int as "purgeEpoch", search_epoch as "searchEpoch",
    not exists (select from purge_job where person_id = $1 and state = 'open') as open
  from person where id = $1`;

export async function readExportGate(query: Query, personId: string): Promise<ExportGate> {
  const [gate] = await query<ExportGate>(select, [personId]);

  return gate!;
}
