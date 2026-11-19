import { expect, it } from "vitest";
import { actionBody, ann, appended, bob, database } from "./fixture";
import { readOutputKey } from "./read-output-key";

it("reads the output key of the newest row of the person's action that has one", async () => {
  const store = await database();
  const key = `actions/${ann}/act-1/${crypto.randomUUID()}`;

  await appended(store, ann, "action", actionBody("act-1", "sending"));
  await appended(store, ann, "action", { ...actionBody("act-1", "done"), outputKey: key });
  await appended(store, ann, "action", actionBody("act-2", "done"));

  expect(await readOutputKey(store.query, ann, "act-1")).toBe(key);
  expect(await readOutputKey(store.query, ann, "act-2")).toBeNull();
  expect(await readOutputKey(store.query, bob, "act-1")).toBeNull();
});
