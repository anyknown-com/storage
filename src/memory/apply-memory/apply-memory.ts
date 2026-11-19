import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRow } from "../../thread/open-row";
import type { ThreadRow } from "../../thread/row";
import type { MemoryChange, MemoryRow, MemoryWrite, StoredMemory } from "../memory";
import { openMemory } from "../seal-memory";
import type { MemoryEdit } from "./memory-edit";
import { memoryStatement } from "./memory-statement";

type Written = ThreadRow & {
  memory: Omit<StoredMemory, "createdAt" | "stateAt"> & Record<"createdAt" | "stateAt", string>;
};

export async function applyMemory(
  store: Store,
  change: MemoryChange | MemoryEdit,
  row: MemoryRow,
): Promise<MemoryWrite | null> {
  const { statement, params: changeParams } = await memoryStatement(store, change);

  const params = [
    change.personId,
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

  const { memory, ...stored } = written;

  return {
    row: await openRow(store, change.personId, stored),
    memory: await openMemory(store, change.personId, {
      ...memory,
      createdAt: new Date(memory.createdAt),
      stateAt: new Date(memory.stateAt),
    }),
  };
}
