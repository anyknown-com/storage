import type { MemoryChange, MemoryContent } from "../memory";
import { addStatement } from "./add-statement";
import { againStatement } from "./again-statement";
import { editStatement } from "./edit-statement";
import type { MemoryEdit } from "./memory-edit";
import { replaceStatement } from "./replace-statement";

function contentParams(memory: MemoryContent): unknown[] {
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

export function memoryStatement(change: MemoryChange | MemoryEdit): {
  statement: string;
  params: unknown[];
} {
  switch (change.action) {
    case "add":
      return {
        statement: addStatement,
        params: [...contentParams(change.memory), JSON.stringify(change.files)],
      };
    case "replace":
      return {
        statement: replaceStatement,
        params: [...contentParams(change.memory), change.replaces],
      };
    case "again":
      return { statement: againStatement, params: [change.memoryId] };
    default:
      return editStatement(change);
  }
}
