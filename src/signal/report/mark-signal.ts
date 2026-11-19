import type { Query } from "../../query";
import type { SignalKey } from "../fire/fire-signal";
import { json } from "../fire/json";
import { columns, type StoredSignal } from "../signal";

type Marked = "nextAt" | "retryAt" | "watch" | "running" | "failing";

export type SignalMarks = Partial<Pick<StoredSignal, Marked>>;

const marks: Record<Marked, [column: string, type: string]> = {
  nextAt: ["next_at", "timestamptz"],
  retryAt: ["retry_at", "timestamptz"],
  watch: ["watch", "jsonb"],
  running: ["running", "jsonb"],
  failing: ["failing", "jsonb"],
};

const value = (type: string, field: unknown) => (type === "jsonb" ? json(field) : field);

// loop bookkeeping: no new revision, conditioned on each value as it was read
export async function markSignal(
  query: Query,
  signal: SignalKey & Pick<StoredSignal, Marked>,
  fields: SignalMarks,
): Promise<StoredSignal | null> {
  const params: unknown[] = [signal.personId, signal.id];
  const read: string[] = [];
  const set: string[] = [];

  for (const key of Object.keys(fields) as Marked[]) {
    const [column, type] = marks[key];

    params.push(value(type, signal[key]), value(type, fields[key]));
    read.push(`${column} is not distinct from $${params.length - 1}::${type}`);
    set.push(`${column} = $${params.length}::${type}`);
  }

  const [stored] = await query<StoredSignal>(
    `update signal set ${set.join(", ")}
     where person_id = $1 and id = $2::uuid and ${read.join(" and ")}
     returning ${columns}`,
    params,
  );

  return stored ?? null;
}
