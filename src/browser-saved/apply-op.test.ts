import { expect, it } from "vitest";
import { actAs, appRole, withLoopRoles } from "../move/loop-roles";
import { applyBrowserSavedOp, itemLimit } from "./apply-op";
import { createBrowserSavedProfile } from "./create-profile";
import { other, owner, profile, setup } from "./fixture";
import { readBrowserSavedPage } from "./read-page";
import type { BrowserSavedOp } from "./types";

const folder = crypto.randomUUID();
const nested = crypto.randomUUID();

function operation(
  itemId: string,
  baseRev: number,
  knownRev: number,
  change: BrowserSavedOp["change"],
): BrowserSavedOp {
  return {
    itemId,
    baseRev,
    knownRev,
    profile,
    opId: crypto.randomUUID(),
    requestDigest: crypto.randomUUID(),
    change,
  };
}

const make = (item: string, parent: string | null, known: number) =>
  operation(item, 0, known, {
    type: "create",
    kind: "folder",
    parent,
    rank: 1,
    payload: { title: "Private title", url: null },
  });

it("replays only the original sealed request, refuses cycles and never resurrects a deleted subtree", async () => {
  const store = await setup();
  const { query } = store;

  await withLoopRoles(query);
  await actAs(query, appRole);
  await createBrowserSavedProfile(store, owner, profile);

  const apply = (op: BrowserSavedOp) => applyBrowserSavedOp(store, owner, op);
  const added = make(folder, null, 0);

  expect(await applyBrowserSavedOp(store, other, added)).toBeNull();
  expect(await apply(added)).toMatchObject({ result: "applied", rev: 1, current: { rev: 1 } });
  expect(await apply(make(nested, folder, 1))).toMatchObject({ result: "applied", rev: 2 });
  expect(await apply(added)).toMatchObject({ result: "applied", rev: 1 });
  expect(
    await apply({ ...added, itemId: nested, requestDigest: crypto.randomUUID() }),
  ).toMatchObject({ result: "reused", current: null });

  const raw = JSON.stringify(
    await query(
      "select payload, request_digest from browser_saved_item cross join browser_saved_op",
    ),
  );

  expect(raw).not.toContain(added.requestDigest);
  expect(raw).not.toContain("Private title");
  expect(
    await apply(operation(folder, 1, 2, { type: "move", parent: nested, rank: 0 })),
  ).toMatchObject({ result: "invalid", rev: 2 });

  const old = operation(folder, 1, 1, { type: "remove" });

  expect(await apply(old)).toMatchObject({
    result: "stale",
    rev: 2,
    current: { id: folder, rev: 1 },
  });
  expect(await apply(operation(nested, 2, 2, { type: "rename", title: "Renamed" }))).toMatchObject({
    result: "applied",
    rev: 3,
    current: { payload: { title: "Renamed" } },
  });
  expect(await apply(old)).toMatchObject({ result: "stale", rev: 2 });
  const payload = await store.vault.seal(owner, { title: "A child", url: "https://example.org/" });

  await query(
    `insert into browser_saved_item (person_id, profile_id, id, kind, parent_id, rank, rev, payload)
    select $1,$2,gen_random_uuid(),'bookmark',$3,n,3,$4 from generate_series(1,65) as n`,
    [owner, profile, nested, payload],
  );

  const remove = operation(folder, 1, 3, { type: "remove" });

  expect(await apply(remove)).toMatchObject({
    result: "applied",
    rev: 4,
    current: { id: folder, payload: null },
  });
  expect(await apply(operation(nested, 3, 3, { type: "rename", title: "Offline" }))).toMatchObject({
    result: "stale",
    rev: 4,
    current: { id: nested, payload: null },
  });
  expect(await apply(make(nested, null, 4))).toMatchObject({ result: "stale", rev: 4 });
  expect(await apply(remove)).toMatchObject({ result: "applied", rev: 4 });

  const first = await readBrowserSavedPage(store, owner, profile, 3);

  if (!first?.next) throw new Error("Missing descendants.");

  const last = await readBrowserSavedPage(store, owner, profile, 3, {
    through: first.rev,
    ...first.next,
  });

  const all = [...first.rows, ...(last?.rows ?? [])];

  expect(new Set(all.map((row) => row.id)).size).toBe(67);
  expect(all.every((row) => row.rev === 4 && row.payload === null && row.parent === null)).toBe(
    true,
  );
});

it("keeps the current title when a rename arrives from an older revision", async () => {
  const store = await setup();
  const apply = (op: BrowserSavedOp) => applyBrowserSavedOp(store, owner, op);

  await createBrowserSavedProfile(store, owner, profile);
  await apply(make(folder, null, 0));
  await apply(operation(folder, 1, 1, { type: "rename", title: "Newer" }));

  expect(await apply(operation(folder, 1, 1, { type: "rename", title: "Older" }))).toMatchObject({
    result: "stale",
    rev: 2,
    current: { rev: 2, payload: { title: "Newer" } },
  });
});

it("answers full without a receipt while a profile holds the item limit", async () => {
  const store = await setup();
  const { query } = store;
  const payload = await store.vault.seal(owner, { title: "Saved", url: "https://example.org/" });
  const apply = (op: BrowserSavedOp) => applyBrowserSavedOp(store, owner, op);
  const added = make(folder, null, 1);

  await createBrowserSavedProfile(store, owner, profile);
  await query("update browser_saved_profile set rev = 1");
  await query(
    `insert into browser_saved_item (person_id, profile_id, id, kind, rank, rev, payload)
    select $1,$2,gen_random_uuid(),'pin',n,1,$3 from generate_series(1,$4::int) as n`,
    [owner, profile, payload, itemLimit],
  );

  expect(await apply(added)).toMatchObject({ result: "full", rev: 1, current: null });
  expect(await query("select op_id from browser_saved_op")).toEqual([]);

  await query(
    `update browser_saved_item set deleted_at = now(), payload = null
    where id = (select id from browser_saved_item limit 1)`,
  );

  expect(await apply(added)).toMatchObject({ result: "applied", rev: 2 });
});
