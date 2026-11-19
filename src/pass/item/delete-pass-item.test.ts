import { describe, expect, it } from "vitest";
import { ann, bob, closePerson, database, githubItem } from "./fixture";
import { deletePassItem } from "./delete-pass-item";
import { insertPassItem } from "./insert-pass-item";

async function withUseAndGrant() {
  const query = await database();

  await insertPassItem(query, githubItem);
  await query(
    `insert into pass_use (person_id, goal_id, action_id, item_id, revision, field, kind, arguments)
    values ($1, gen_random_uuid(), gen_random_uuid(), $2, 1, 'password', 'auth', '{}')`,
    [ann, githubItem.itemId],
  );
  await query(
    `insert into pass_grant (person_id, goal_id, item_id, revision, field, kind, recipient)
    values ($1, gen_random_uuid(), $2, 1, 'password', 'auth', '{}')`,
    [ann, githubItem.itemId],
  );

  return query;
}

describe("deletePassItem", () => {
  it("removes the item with its values, uses and grants", async () => {
    const query = await withUseAndGrant();

    expect(await deletePassItem(query, ann, githubItem.itemId)).toBe(true);

    for (const table of ["pass_item", "pass_value", "pass_use", "pass_grant"]) {
      expect(await query(`select 1 from ${table}`)).toEqual([]);
    }
  });

  it("is false for an item that is gone or of another person", async () => {
    const query = await withUseAndGrant();

    expect(await deletePassItem(query, bob, githubItem.itemId)).toBe(false);
    expect(await deletePassItem(query, ann, githubItem.itemId)).toBe(true);
    expect(await deletePassItem(query, ann, githubItem.itemId)).toBe(false);
  });

  it("fails after the person is marked for deletion", async () => {
    const query = await withUseAndGrant();

    await closePerson(query, ann);

    await expect(deletePassItem(query, ann, githubItem.itemId)).rejects.toThrow(
      "pass_person_closed",
    );
    expect(await query("select 1 from pass_item")).toHaveLength(1);
  });
});
