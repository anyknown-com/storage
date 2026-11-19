import type { Store } from "../../store";
import type { SignalKey } from "../fire/fire-signal";
import { json } from "../fire/json";
import { openSignal, sealValue } from "../sealed";
import { columns, type StoredSignal } from "../signal";
import { type SealedMark, storedTokensOf } from "./stored-tokens-of";

type Marked = "nextAt" | "retryAt" | "watch" | "running" | "failing";

export type SignalMarks = Partial<Pick<StoredSignal, Marked>>;

const marks: Record<Marked, [column: string, type: string]> = {
  nextAt: ["next_at", "timestamptz"],
  retryAt: ["retry_at", "timestamptz"],
  watch: ["watch", "jsonb"],
  running: ["running", "jsonb"],
  failing: ["failing", "jsonb"],
};

const sealedMarks: ReadonlySet<Marked> = new Set(["watch", "failing"]);

const isSealed = (key: Marked): key is SealedMark => sealedMarks.has(key);

const value = (type: string, field: unknown) => (type === "jsonb" ? json(field) : field);

// loop bookkeeping: no new revision, conditioned on each value as it was read
export async function markSignal(
  store: Store,
  signal: SignalKey & Pick<StoredSignal, Marked>,
  fields: SignalMarks,
): Promise<StoredSignal | null> {
  const { personId } = signal;
  const keys = Object.keys(fields) as Marked[];
  const tokens = await storedTokensOf(store, signal, keys.filter(isSealed));

  if (!tokens) return null;

  const params: unknown[] = [personId, signal.id];
  const read: string[] = [];
  const set: string[] = [];

  for (const key of keys) {
    const [column, type] = marks[key];

    const [was, now] = isSealed(key)
      ? [json(tokens[key]), json(await sealValue(store, personId, fields[key]))]
      : [value(type, signal[key]), value(type, fields[key])];

    params.push(was, now);
    read.push(`${column} is not distinct from $${params.length - 1}::${type}`);
    set.push(`${column} = $${params.length}::${type}`);
  }

  const [stored] = await store.query<StoredSignal>(
    `update signal set ${set.join(", ")}
     where person_id = $1 and id = $2::uuid and ${read.join(" and ")}
     returning ${columns}`,
    params,
  );

  return stored ? openSignal(store, personId, stored) : null;
}
