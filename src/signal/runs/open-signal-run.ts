import type { Store } from "../../store";
import type { StoredSignalRun } from "./signal-run";

export async function openSignalRun(
  { vault }: Store,
  personId: string,
  stored: StoredSignalRun,
): Promise<StoredSignalRun> {
  const openSealed = (token: unknown) =>
    token === null ? null : vault.open(personId, token as string);

  const [summary, error] = await Promise.all([
    openSealed(stored.summary),
    openSealed(stored.error),
  ]);

  return {
    ...stored,
    summary: summary as string | null,
    error: error as StoredSignalRun["error"],
  };
}
