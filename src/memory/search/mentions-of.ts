import type { ThreadRow } from "../../thread/row";
import { hasTerm } from "./has-term";
import type { ThreadMentions } from "./types";

const textOf = (row: ThreadRow) => (row.body as { text?: string } | null)?.text ?? "";

export function mentionsOf(rows: ThreadRow[], terms: string[], limit: number): ThreadMentions {
  const found = rows.filter((row) => terms.some((term) => hasTerm(textOf(row), term)));

  return { count: found.length, rows: found.toSorted((a, b) => b.seq - a.seq).slice(0, limit) };
}
