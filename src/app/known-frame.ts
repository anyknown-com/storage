import type { Query } from "../query";

const select = `select exists (select 1 from app_receipt where person_id = $1 and frame_id = $2)
  as known`;

export async function knownFrame(
  query: Query,
  personId: string,
  frameId: string,
): Promise<boolean> {
  const [row] = await query<{ known: boolean }>(select, [personId, frameId]);

  return row?.known ?? false;
}
