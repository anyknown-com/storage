import { type Json, sealWalk } from "../../seal";
import type { Store } from "../../store";
import { findLink, linkPaths } from "../seal-memory";
import { attachStatement } from "./attach-statement";
import { detachStatement } from "./detach-statement";
import { linkChangedStatement } from "./link-changed-statement";
import type { MemoryEdit } from "./memory-edit";

type LinkEdit = Extract<MemoryEdit, { link: unknown } | { action: "detach" | "link-changed" }>;

export async function linkStatement(
  store: Store,
  change: LinkEdit,
): Promise<{ statement: string; params: unknown[] }> {
  const { personId, memoryId } = change;
  const seal = (value: Json) => store.vault.seal(personId, value);
  const url = "link" in change ? change.link.url : "url" in change ? change.url : change.target;
  const known = await findLink(store, personId, memoryId, url);
  const stored = known && JSON.stringify(known.stored);
  const name = known && (await seal(known.name));

  switch (change.action) {
    case "attach": {
      const [link] = known ? [null] : ((await sealWalk([change.link], linkPaths, seal)) as Json[]);

      return {
        statement: attachStatement,
        params: [
          memoryId,
          null,
          null,
          link === null ? null : JSON.stringify(link),
          await seal(change.link.name),
        ],
      };
    }
    case "detach":
      return { statement: detachStatement, params: [memoryId, change.target, stored, name] };
    case "link-changed":
      return { statement: linkChangedStatement, params: [memoryId, stored, change.hash, name] };
  }
}
