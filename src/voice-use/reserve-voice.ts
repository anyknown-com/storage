import type { Store } from "../store";
import type { VoiceKind, VoiceReservation } from "./types";

// Writing -1 over the cap makes the check reject the whole statement.
const statement = `insert into voice_use (person_id, day, kind, amount)
  values ($1, $2::date, $3, case when $4::integer <= $5::integer then $4::integer else -1 end)
  on conflict (person_id, day, kind) do update set amount = case
    when voice_use.amount::bigint + excluded.amount <= $5::integer
    then voice_use.amount::bigint + excluded.amount else -1 end
  returning day::text as day`;

export async function reserveVoice(
  { query }: Store,
  personId: string,
  day: string,
  kind: VoiceKind,
  amount: number,
  cap: number,
): Promise<VoiceReservation | null> {
  const written = await query<{ day: string }>(statement, [personId, day, kind, amount, cap]).catch(
    (error: unknown) => {
      if (error instanceof Error && error.message.includes("voice_use_amount_not_negative"))
        return null;

      throw error;
    },
  );

  const [row] = written ?? [];

  return row ? { personId, day: row.day, kind, amount } : null;
}
