import { expect, it } from "vitest";
import { other, owner, profile, setup } from "../browser-saved/fixture";
import { importRows } from "./import-rows";
import { actAs, appRole, withLoopRoles } from "./loop-roles";

it("caps the committed saved rows across chunks without counting retries or tombstones", async () => {
  const { query, vault } = await setup();

  await query("update person set importing = true where id = $1", [owner]);
  await query("insert into browser_saved_profile (person_id, id) values ($1, $2)", [
    other,
    profile,
  ]);
  await withLoopRoles(query);
  await actAs(query, appRole);

  const profiles = Array.from({ length: 16 }, (_, i) => ({
    person_id: owner,
    id: i === 0 ? profile : crypto.randomUUID(),
    rev: 1,
  }));

  expect(await importRows(query, owner, "browser_saved_profile", profiles)).toBe(16);
  expect(await importRows(query, owner, "browser_saved_profile", profiles)).toBe(16);

  const payload = await vault.seal(owner, { title: "A", url: "https://example.org" });

  await query(
    `insert into browser_saved_item (person_id, profile_id, id, kind, rank, rev, payload)
      select $1,$2,gen_random_uuid(),'pin',n,1,$3 from generate_series(1,49999) as n`,
    [owner, profile, payload],
  );

  const pin = {
    person_id: owner,
    profile_id: profile,
    id: crypto.randomUUID(),
    kind: "pin",
    parent_id: null,
    rank: 0,
    rev: 1,
    payload,
    deleted_at: null,
  };

  const deleted = {
    ...pin,
    id: crypto.randomUUID(),
    payload: null,
    deleted_at: new Date().toISOString(),
  };

  const batch = [pin, deleted];

  expect(await importRows(query, owner, "browser_saved_item", batch)).toBe(50_001);
  expect(await importRows(query, owner, "browser_saved_item", batch)).toBe(50_001);

  const second = { ...pin, profile_id: profiles[1].id };

  await expect(
    importRows(query, owner, "browser_saved_item", [second, { ...pin, id: crypto.randomUUID() }]),
  ).rejects.toMatchObject({ name: "SavedImportFullError" });
  expect(await importRows(query, owner, "browser_saved_item", batch)).toBe(50_001);
  expect(await importRows(query, owner, "browser_saved_item", [second])).toBe(50_002);
  await expect(
    importRows(query, owner, "browser_saved_profile", [
      { ...profiles[0], id: crypto.randomUUID() },
    ]),
  ).rejects.toMatchObject({ name: "SavedImportFullError" });
  expect(await importRows(query, owner, "browser_saved_profile", profiles)).toBe(16);
});
