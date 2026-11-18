import { attachStatement } from "./attach-statement";
import { detachStatement } from "./detach-statement";
import { linkChangedStatement } from "./link-changed-statement";
import type { MemoryEdit } from "./memory-edit";
import { setStatement } from "./set-statement";
import { stateStatement } from "./state-statement";

export function editStatement(change: MemoryEdit): { statement: string; params: unknown[] } {
  switch (change.action) {
    case "set":
      return {
        statement: setStatement,
        params: [
          change.memoryId,
          change.rev ?? null,
          JSON.stringify(
            (["scope", "read"] as const).filter((field) => change[field] !== undefined),
          ),
          change.scope ?? null,
          change.read ?? null,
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
      return {
        statement: attachStatement,
        params:
          "file" in change
            ? [change.memoryId, change.file.fileId, change.file.kind, null]
            : [change.memoryId, null, null, JSON.stringify(change.link)],
      };
    case "detach":
      return { statement: detachStatement, params: [change.memoryId, change.target] };
    case "link-changed":
      return {
        statement: linkChangedStatement,
        params: [change.memoryId, change.url, change.hash],
      };
  }
}
