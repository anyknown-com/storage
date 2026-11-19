import type { Store } from "../store";
import { today } from "../usage/usage";

const select = `select coalesce(sum(amount), 0)::float8 as seconds from voice_use
  where person_id = $1 and day = ${today} and kind in ('openai', 'nova')`;

export async function readVoiceSeconds({ query }: Store, personId: string): Promise<number> {
  const [row] = await query<{ seconds: number }>(select, [personId]);

  return row?.seconds ?? 0;
}
