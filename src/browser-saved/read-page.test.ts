import { expect, it } from "vitest";
import { createBrowserSavedProfile } from "./create-profile";
import { other, owner, profile, setup } from "./fixture";
import { readBrowserSavedPage } from "./read-page";

it("returns every tombstone at a shared revision and refuses to mix changing snapshots", async () => {
  const store = await setup();

  await store.query("insert into browser_saved_profile values ($1,$2,2)", [owner, profile]);
  await store.query(
    `insert into browser_saved_item (person_id, profile_id, id, kind, rank, rev, deleted_at)
     select $1,$2,gen_random_uuid(),'bookmark',n,2,now() from generate_series(1,65) as n`,
    [owner, profile],
  );

  const first = await readBrowserSavedPage(store, owner, profile, 1);

  expect(first?.rows).toHaveLength(64);
  expect(first?.next).toBeTruthy();

  if (!first?.next) throw new Error("Missing page cursor.");

  const cursor = { ...first.next, through: first.rev };
  const last = await readBrowserSavedPage(store, owner, profile, 1, cursor);
  const rows = [...first.rows, ...(last?.rows ?? [])];

  expect(new Set(rows.map((row) => row.id)).size).toBe(65);
  expect(rows.every((row) => row.payload === null && row.rev === 2)).toBe(true);
  expect(last?.next).toBeNull();
  expect(await readBrowserSavedPage(store, other, profile, 0)).toBeUndefined();
  expect(await createBrowserSavedProfile(store, other, profile)).toBe("paired");
  expect(await createBrowserSavedProfile(store, other, profile)).toBe("paired");
  expect(await readBrowserSavedPage(store, other, profile, 0)).toEqual({
    profile,
    after: 0,
    rev: 0,
    rows: [],
    next: null,
  });

  await store.query("update browser_saved_profile set rev = 3 where person_id = $1 and id = $2", [
    owner,
    profile,
  ]);
  expect(await readBrowserSavedPage(store, owner, profile, 1, cursor)).toBeNull();
});
