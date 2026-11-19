import type { Json } from "../../seal";
import type { Store } from "../../store";

export const sealValue = async ({ vault }: Store, personId: string, value: unknown) =>
  value === null || value === undefined ? null : vault.seal(personId, value as Json);
