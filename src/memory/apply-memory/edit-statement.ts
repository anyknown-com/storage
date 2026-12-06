import type { Store } from "../../store";
import { attachStatement } from "./attach-statement";
import { linkStatement } from "./link-statement";
import type { MemoryEdit } from "./memory-edit";
import { setStatement } from "./set-statement";
import { stateStatement } from "./state-statement";

export async function editStatement(
  store: Store,
  change: MemoryEdit,
): Promise<{ statement: string; params: unknown[] }> {
  switch (change.action) {
    case "set":
      return {
        statement: setStatement,
        params: [
          change.memoryId,
          change.rev ?? null,
          JSON.stringify(
            (["scope", "read", "cite", "category"] as const).filter(
              (field) => change[field] !== undefined,
            ),
          ),
          change.scope ?? null,
          change.read ?? null,
          change.cite ?? null,
          change.category ?? null,
        ],
      };
    case "delete":
      return {
        statement: stateStatement("delete", "live", "deleted"),
        params: [change.memoryId, change.rev ?? null],
      };
    case "restore":
      return {
        statement: stateStatement("restore", "deleted", "live"),
        params: [change.memoryId, change.rev ?? null],
      };
    case "attach":
      if ("file" in change) {
        return {
          statement: attachStatement,
          params: [change.memoryId, change.file.fileId, change.file.kind, null, null],
        };
      }

      return linkStatement(store, change);
    default:
      return linkStatement(store, change);
  }
}
