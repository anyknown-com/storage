import type { Query } from "../../query";
import type { PassUse } from "./types";
import { useColumns } from "./use-columns";

const select = `select ${useColumns("u")} from pass_use as u
  where u.person_id = $1 and u.action_id = $2`;

export async function readPassUse(
  query: Query,
  personId: string,
  actionId: string,
): Promise<PassUse | null> {
  const [use] = await query<PassUse>(select, [personId, actionId]);

  return use ?? null;
}
