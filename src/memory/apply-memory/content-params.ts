import type { Store } from "../../store";
import type { MemoryContent } from "../memory";
import { sealContent } from "../seal-memory";

export async function contentParams(
  store: Store,
  personId: string,
  content: MemoryContent,
): Promise<unknown[]> {
  const memory = await sealContent(store, personId, content);

  return [
    memory.id,
    memory.scopeId,
    memory.read,
    memory.title,
    memory.when,
    memory.body,
    memory.source,
    memory.agreed,
    memory.alwaysSeq,
    memory.alwaysRev,
    memory.scopeBy,
    memory.readBy,
    memory.fromSeq,
  ];
}
