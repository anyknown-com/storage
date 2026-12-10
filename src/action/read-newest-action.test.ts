import { expect, it } from "vitest";
import { createSubThread } from "../sub-thread/create-sub-thread";
import { appendRow } from "../thread/append-row";
import { actionBody, ann, appended, bob, database } from "./fixture";
import { readNewestAction } from "./read-newest-action";

it("returns the newest row of the action in any sub-thread of its person only", async () => {
  const store = await database();
  const subThreadId = crypto.randomUUID();

  await createSubThread(store, { personId: ann, id: subThreadId, title: "Trip", kind: "task" });
  await appended(store, ann, "action", actionBody("mail-1", "sending"));

  const done = await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "action",
    subThreadId,
    body: actionBody("mail-1", "done"),
  });

  expect(await readNewestAction(store, ann, "mail-1")).toMatchObject({ id: done.id, subThreadId });
  expect(await readNewestAction(store, bob, "mail-1")).toBeNull();
});
