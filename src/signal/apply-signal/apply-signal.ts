import type { Query } from "../../query";
import { lostSeqRace } from "../../thread/lost-seq-race";
import type { ThreadRow } from "../../thread/row";
import type { SignalChange, SignalRow, SignalWrite, StoredSignal } from "../signal";
import { signalStatement } from "./signal-statement";

type JsonSignal = Omit<StoredSignal, "nextAt" | "retryAt" | "createdAt" | "updatedAt"> &
  Record<"nextAt" | "retryAt", string | null> &
  Record<"createdAt" | "updatedAt", string>;

type JsonRow = Omit<ThreadRow, "createdAt"> & { createdAt: string };

type Written = ThreadRow & { signal: JsonSignal; late: JsonRow | null };

const date = (value: string | null) => (value === null ? null : new Date(value));

export async function applySignal(
  query: Query,
  change: SignalChange,
  row: SignalRow,
): Promise<SignalWrite | null> {
  const { statement, params: changeParams } = signalStatement(change);

  const params = [
    change.personId,
    row.id,
    row.runId ?? null,
    row.model ?? null,
    change.by,
    ...changeParams,
  ];

  const [written] = await query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { signal, late, ...stored } = written;

  return {
    row: stored,
    late: late && { ...late, createdAt: new Date(late.createdAt) },
    signal: {
      ...signal,
      nextAt: date(signal.nextAt),
      retryAt: date(signal.retryAt),
      createdAt: new Date(signal.createdAt),
      updatedAt: new Date(signal.updatedAt),
    },
  };
}
