import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { commitWorkspaceAction } from "./commit-workspace-action";
import { ann, database, emptyRow, goal, openedRow, stale } from "./fixture";
import { insertWorkspace } from "./insert-workspace";
import { readWorkspace } from "./read-workspace";

const action = "00000000-0000-0000-0000-0000000000a1";

async function threadIds({ query }: Store) {
  const rows = await query<{ id: string }>("select id from thread where person_id = $1", [ann]);

  return rows.map(({ id }) => id);
}

function actionRow(id = action) {
  return {
    id,
    kind: "action" as const,
    body: { actionId: id, tool: "repo_open", kind: "read", scope: goal, state: "done" },
  };
}

describe("commitWorkspaceAction", () => {
  it("moves the workspace to a new revision and stores the action row in one statement", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);

    const committed = await commitWorkspaceAction(
      store,
      openedRow,
      stored?.revision ?? stale,
      actionRow(),
    );

    expect(committed?.workspace).toEqual({
      scope: goal,
      backup: openedRow.backup,
      repo: "anyknown-com/loop",
      baseRef: "main",
      baseSha: "9f2c1e0",
      revision: expect.any(String),
      updatedAt: expect.any(Date),
    });
    expect(committed?.workspace.revision).not.toBe(stored?.revision);
    expect(committed?.row).toMatchObject({
      id: action,
      seq: 1,
      kind: "action",
      body: actionRow().body,
    });
    expect(await readWorkspace(store, ann, goal)).toEqual(committed?.workspace);
    expect(await threadIds(store)).toEqual([action]);
    await expectSealed(store.query, "workspace");
    await expectSealed(store.query, "thread");
  });

  it("writes the bytes of the backup record with the commit", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);
    const sized = { ...openedRow, backup: { id: "bk-3", dir: "/workspace", size: 4096 } };

    await commitWorkspaceAction(store, sized, stored?.revision ?? stale, actionRow());

    expect(
      await store.query("select bytes::float8 as bytes from workspace where person_id = $1", [ann]),
    ).toEqual([{ bytes: 4096 }]);
  });

  it("stores neither the workspace change nor the action row on a stale revision", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);

    expect(await commitWorkspaceAction(store, openedRow, stale, actionRow())).toBeNull();
    expect(
      await commitWorkspaceAction(store, { ...openedRow, scope: "none" }, stale, actionRow()),
    ).toBeNull();
    expect(await readWorkspace(store, ann, goal)).toEqual(stored);
    expect(await threadIds(store)).toEqual([]);
  });

  it("refuses the second of two commits on one revision", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);
    const base = stored?.revision ?? stale;
    const first = await commitWorkspaceAction(store, openedRow, base, actionRow());

    const second = await commitWorkspaceAction(
      store,
      { ...openedRow, baseSha: "0000000" },
      base,
      actionRow(crypto.randomUUID()),
    );

    expect(second).toBeNull();
    expect(await readWorkspace(store, ann, goal)).toEqual(first?.workspace);
    expect(await threadIds(store)).toEqual([action]);
  });

  it("stores neither when the action id is already a thread row", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);
    const base = stored?.revision ?? stale;
    const first = await commitWorkspaceAction(store, openedRow, base, actionRow());

    await expect(
      commitWorkspaceAction(
        store,
        { ...openedRow, baseSha: "0000000" },
        first?.workspace.revision ?? stale,
        actionRow(),
      ),
    ).rejects.toThrow(/thread_person_id_id_key/);
    expect(await readWorkspace(store, ann, goal)).toEqual(first?.workspace);
  });
});
