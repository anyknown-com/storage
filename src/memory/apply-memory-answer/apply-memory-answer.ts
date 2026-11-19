import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRow } from "../../thread/open-row";
import type { NewThreadRow, ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import type { MemoryRow, MemoryWrite, StoredMemory } from "../memory";
import { openMemory, sealContent } from "../seal-memory";
import { answerStatement } from "./answer-statement";
import type { MemoryAnswerChange } from "./memory-answer-change";

const statements = {
  add: answerStatement("add"),
  replace: answerStatement("replace"),
  set: answerStatement("set"),
  delete: answerStatement("delete"),
};

function proposalOf(change: MemoryAnswerChange): MemoryAnswerChange {
  switch (change.action) {
    case "add":
      return { action: "add", memory: change.memory };
    case "replace":
      return {
        action: "replace",
        memoryId: change.memoryId,
        rev: change.rev,
        memory: change.memory,
      };
    case "set": {
      const { memoryId, rev, scope, read, source } = change;

      return { action: "set", memoryId, rev, scope, read, source };
    }
    case "delete":
      return {
        action: "delete",
        memoryId: change.memoryId,
        rev: change.rev,
        source: change.source,
      };
  }
}

type Dated<Row, Key extends keyof Row> = Omit<Row, Key> & Record<Key, string>;

type Answered = ThreadRow & { open: boolean } & (
    | {
        memoryRow: Dated<ThreadRow, "createdAt">;
        memory: Dated<StoredMemory, "createdAt" | "stateAt">;
      }
    | { memoryRow: null; memory: null }
  );

export async function applyMemoryAnswer(
  store: Store,
  input: NewThreadRow & { kind: "input" },
  change: MemoryAnswerChange,
  row: MemoryRow,
): Promise<{ input: ThreadRow; write: MemoryWrite | null; stale: boolean } | "deleting"> {
  const statement = statements[change.action];
  const { personId } = input;
  const proposal = proposalOf(change);

  const sealed =
    "memory" in proposal
      ? { ...proposal, memory: await sealContent(store, personId, proposal.memory) }
      : proposal;

  const params = [
    personId,
    row.id,
    row.runId ?? null,
    row.model ?? null,
    "person",
    input.id,
    input.itemId ?? null,
    input.runId ?? null,
    input.model ?? null,
    JSON.stringify(await sealBody(store, personId, "input", input.body)),
    JSON.stringify(sealed),
    await store.vault.seal(personId, null),
  ];

  const run = () =>
    store.query<Answered>(statement, params).catch((error: unknown) => {
      if (lostSeqRace(error)) return store.query<Answered>(statement, params);

      throw error;
    });

  const first = await run();
  const [answered] = first[0].id === null && first[0].open ? await run() : first;

  if (answered.id === null && !answered.open) return "deleting";
  if (answered.id === null) throw new Error("Could not store the memory answer input");

  const { memoryRow, memory, open: _, ...stored } = answered;
  const opened = await openRow(store, personId, stored);

  if (!memoryRow) return { input: opened, write: null, stale: change.action !== "add" };

  return {
    input: opened,
    write: {
      row: await openRow(store, personId, {
        ...memoryRow,
        createdAt: new Date(memoryRow.createdAt),
      }),
      memory: await openMemory(store, personId, {
        ...memory,
        createdAt: new Date(memory.createdAt),
        stateAt: new Date(memory.stateAt),
      }),
    },
    stale: false,
  };
}
