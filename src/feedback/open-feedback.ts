import type { Store } from "../store";
import type { StoredFeedback } from "./feedback";

export async function openFeedback(
  { vault }: Store,
  stored: StoredFeedback,
): Promise<StoredFeedback> {
  const openSealed = (token: string | null) =>
    token === null ? null : (vault.open(stored.personId, token) as Promise<string>);

  const [text, summary, cause, unsure] = await Promise.all([
    openSealed(stored.text),
    openSealed(stored.summary),
    openSealed(stored.cause),
    openSealed(stored.unsure),
  ]);

  return { ...stored, text: text as string, summary, cause, unsure };
}
