import { isToken, type Json } from "../text";
import type { Open } from "./types";

export async function openTokensIn(value: Json, open: Open): Promise<Json> {
  if (isToken(value)) return open(value);
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return Promise.all(value.map((child) => openTokensIn(child, open)));

  const entries = await Promise.all(
    Object.entries(value).map(async ([key, child]) => [key, await openTokensIn(child, open)]),
  );

  return Object.fromEntries(entries);
}
