import type { Store } from "../store";

export const sealFeedback = async ({ vault }: Store, personId: string, value?: string | null) =>
  value === null || value === undefined ? null : vault.seal(personId, value);
