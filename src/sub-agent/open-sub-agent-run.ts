import type { Store } from "../store";
import type { StoredSubAgentRun } from "./sub-agent-run";

export async function openSubAgentRun(
  { vault }: Store,
  personId: string,
  stored: StoredSubAgentRun,
): Promise<StoredSubAgentRun> {
  const [title, prompt, summary] = await Promise.all([
    vault.open(personId, stored.title),
    vault.open(personId, stored.prompt),
    stored.summary === null ? null : vault.open(personId, stored.summary),
  ]);

  return {
    ...stored,
    title: title as string,
    prompt: prompt as string,
    summary: summary as string | null,
  };
}
