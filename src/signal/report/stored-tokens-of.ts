import type { Store } from "../../store";
import type { SignalKey } from "../fire/fire-signal";
import type { StoredSignal } from "../signal";
import { sameJson } from "./same-json";

export type SealedMark = "watch" | "failing";

type Tokens = Partial<Record<SealedMark, string | null>>;

const select = `select watch, failing from signal where person_id = $1 and id = $2::uuid`;

export async function storedTokensOf(
  { query, vault }: Store,
  signal: SignalKey & Pick<StoredSignal, SealedMark>,
  marks: SealedMark[],
): Promise<Tokens | null> {
  if (marks.length === 0) return {};

  const [stored] = await query<Record<SealedMark, string | null>>(select, [
    signal.personId,
    signal.id,
  ]);

  if (!stored) return null;

  for (const mark of marks) {
    const token = stored[mark];
    const opened = token === null ? null : await vault.open(signal.personId, token);

    if (!sameJson(opened, signal[mark])) return null;
  }

  return Object.fromEntries(marks.map((mark) => [mark, stored[mark]]));
}
