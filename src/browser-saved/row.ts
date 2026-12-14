import type { Vault } from "../store";
import type { BrowserSavedRow } from "./types";

export type SealedRow = Omit<BrowserSavedRow, "payload"> & { payload: string | null };

export const columns = `id, kind, parent_id as parent, rank, rev::float8 as rev, payload`;

export async function openRow(
  vault: Vault,
  personId: string,
  row: SealedRow,
): Promise<BrowserSavedRow> {
  const { payload, ...fields } = row;

  if (payload === null) return { ...fields, payload: null };

  const value = await vault.open(personId, payload);

  if (
    typeof value !== "object" ||
    !value ||
    Array.isArray(value) ||
    typeof value.title !== "string" ||
    (value.url !== null && typeof value.url !== "string") ||
    (row.kind === "folder") !== (value.url === null)
  ) {
    throw new Error("Invalid saved item.");
  }

  return { ...fields, payload: { title: value.title, url: value.url } };
}
