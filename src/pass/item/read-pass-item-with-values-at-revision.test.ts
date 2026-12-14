import { expect, it } from "vitest";
import type { Query } from "../../query";
import { ann, bob, bytesOf, database, githubItem, sealed } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItemWithValuesAtRevision } from "./read-pass-item-with-values-at-revision";
import { updatePassItem } from "./update-pass-item";

it("reads only the approved sealed fields at the owner's exact revision in one query", async () => {
  const query = await database();
  const { itemId } = githubItem;
  let calls = 0;

  const counted: Query = (statement, params) => {
    calls += 1;

    return query(statement, params);
  };

  await insertPassItem(query, githubItem);
  await updatePassItem(query, {
    ...githubItem,
    fromRevision: 1,
    card: sealed(4),
    values: [
      { field: "postal-code", value: sealed(5) },
      { field: "street-address", value: sealed(6) },
    ],
  });

  const fields = ["postal-code"];
  const found = await readPassItemWithValuesAtRevision(counted, ann, itemId, 2, fields);

  expect(calls).toBe(1);
  expect(found?.item.revision).toBe(2);
  expect(bytesOf(found!.item.card)).toEqual(sealed(4));
  expect(found?.values.map(({ field, value }) => ({ field, value: bytesOf(value) }))).toEqual([
    { field: "postal-code", value: sealed(5) },
  ]);
  expect(await readPassItemWithValuesAtRevision(query, bob, itemId, 2, fields)).toBeNull();
  expect(await readPassItemWithValuesAtRevision(query, ann, itemId, 1, fields)).toBeNull();
  expect(
    await readPassItemWithValuesAtRevision(query, ann, itemId, 2, [...fields, "absent"]),
  ).toBeNull();
  expect(await readPassItemWithValuesAtRevision(query, ann, itemId, 2, [])).toBeNull();
});
