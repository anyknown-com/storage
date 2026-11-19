import type { Query } from "../query";
import type { VoiceReservation } from "./types";

const statement = `update voice_use set amount = greatest(0, amount::bigint + $5::integer - $4::integer)
  where person_id = $1 and day = $2::date and kind = $3`;

export async function settleVoice(
  query: Query,
  reservation: VoiceReservation,
  used: number | null,
): Promise<void> {
  if (used === null) return;

  const { personId, day, kind, amount } = reservation;

  await query(statement, [personId, day, kind, amount, used]);
}
