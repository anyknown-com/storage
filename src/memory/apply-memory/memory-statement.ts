import type { Store } from "../../store";
import type { MemoryChange } from "../memory";
import { addStatement } from "./add-statement";
import { againStatement } from "./again-statement";
import { contentParams } from "./content-params";
import { editStatement } from "./edit-statement";
import type { MemoryEdit } from "./memory-edit";
import { replaceStatement } from "./replace-statement";

async function statementOf(
  store: Store,
  change: MemoryChange | MemoryEdit,
): Promise<{ statement: string; params: unknown[] }> {
  switch (change.action) {
    case "add":
      return {
        statement: addStatement,
        params: [
          ...(await contentParams(store, change.personId, change.memory)),
          JSON.stringify(change.files),
          change.memory.cite ?? null,
          change.memory.category ?? null,
        ],
      };
    case "replace":
      return {
        statement: replaceStatement,
        params: [...(await contentParams(store, change.personId, change.memory)), change.replaces],
      };
    case "again":
      return { statement: againStatement, params: [change.memoryId] };
    default:
      return editStatement(store, change);
  }
}

export async function memoryStatement(
  store: Store,
  change: MemoryChange | MemoryEdit,
): Promise<{ statement: string; params: unknown[] }> {
  const { statement, params } = await statementOf(store, change);

  return { statement, params: [...params, await store.vault.seal(change.personId, null)] };
}
