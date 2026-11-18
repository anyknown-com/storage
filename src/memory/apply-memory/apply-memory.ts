import type { Query } from "../../query";
import { lostSeqRace } from "../../thread/lost-seq-race";
import type { ThreadRow } from "../../thread/row";
import type { MemoryChange, MemoryRow, MemoryWrite, StoredMemory } from "../memory";
import type { MemoryEdit } from "./memory-edit";
import { memoryStatement } from "./memory-statement";

type Written = ThreadRow & {
  memory: Omit<StoredMemory, "createdAt" | "stateAt"> & Record<"createdAt" | "stateAt", string>;
};

export async function applyMemory(
  query: Query,
  change: MemoryChange | MemoryEdit,
  row: MemoryRow,
): Promise<MemoryWrite | null> {
  const { statement, params: changeParams } = memoryStatement(change);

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

  const { memory, ...stored } = written;

  return {
    row: stored,
    memory: { ...memory, createdAt: new Date(memory.createdAt), stateAt: new Date(memory.stateAt) },
  };
}
