import type { Query } from "../query";
import type { AppFrame } from "./receipt/types";

const select = `select exists (
    select 1 from app_receipt
    where person_id = $1 and frame_id = $2 and app_id = $3 and kind = $4
  ) as known`;

export async function knownFrame(query: Query, frame: AppFrame, kind: string): Promise<boolean> {
  const [row] = await query<{ known: boolean }>(select, [
    frame.personId,
    frame.frameId,
    frame.appId,
    kind,
  ]);

  return row?.known ?? false;
}
