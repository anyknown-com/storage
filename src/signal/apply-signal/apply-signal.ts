import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRow } from "../../thread/open-row";
import type { ThreadRow } from "../../thread/row";
import { openSignal } from "../sealed";
import type { SignalChange, SignalRow, SignalWrite, StoredSignal } from "../signal";
import { signalStatement } from "./signal-statement";

type JsonSignal = Omit<StoredSignal, "nextAt" | "retryAt" | "createdAt" | "updatedAt"> &
  Record<"nextAt" | "retryAt", string | null> &
  Record<"createdAt" | "updatedAt", string>;

type JsonRow = Omit<ThreadRow, "createdAt"> & { createdAt: string };

type Written = ThreadRow & { signal: JsonSignal; late: JsonRow | null };

const date = (value: string | null) => (value === null ? null : new Date(value));

export async function applySignal(
  store: Store,
  change: SignalChange,
  row: SignalRow,
): Promise<SignalWrite | null> {
  const { personId } = change;
  const { statement, params: changeParams } = await signalStatement(store, change);

  const params = [
    personId,
    row.id,
    row.runId ?? null,
    row.model ?? null,
    change.by,
    ...changeParams,
  ];

  const [written] = await store.query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { signal, late, ...stored } = written;

  return {
    row: await openRow(store, personId, stored),
    late:
      late && (await openRow(store, personId, { ...late, createdAt: new Date(late.createdAt) })),
    signal: await openSignal(store, personId, {
      ...signal,
      nextAt: date(signal.nextAt),
      retryAt: date(signal.retryAt),
      createdAt: new Date(signal.createdAt),
      updatedAt: new Date(signal.updatedAt),
    }),
  };
}
