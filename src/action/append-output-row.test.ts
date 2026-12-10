import { expect, it } from "vitest";
import { admitBytes } from "../pending-bytes/admit-bytes";
import { createSubThread } from "../sub-thread/create-sub-thread";
import { readRow } from "../thread/read-row";
import { appendOutputRow } from "./append-output-row";
import { actionBody, ann, database } from "./fixture";

const outputRow = (outputKey: string, id = crypto.randomUUID()) => ({
  personId: ann,
  id,
  body: { ...actionBody("act-1", "done"), outputKey },
});

const intents = ({ query }: Awaited<ReturnType<typeof database>>) =>
  query<{ key: string }>("select key from pending_bytes where person_id = $1", [ann]);

it("writes the row that names the key and consumes the intent of that key in one statement", async () => {
  const store = await database();
  const key = `actions/${ann}/act-1/${crypto.randomUUID()}`;
  const row = outputRow(key);

  await admitBytes(store.query, ann, key, 3000, 1_000_000);

  expect(await appendOutputRow(store, row)).toMatchObject({
    id: row.id,
    kind: "action",
    body: row.body,
  });
  expect(await intents(store)).toEqual([]);
  expect(await appendOutputRow(store, row)).toMatchObject({ id: row.id, body: row.body });
});

it("writes no row when the intent of the key is gone", async () => {
  const store = await database();
  const row = outputRow(`actions/${ann}/act-1/${crypto.randomUUID()}`);

  expect(await appendOutputRow(store, row)).toBeNull();
  expect(await readRow(store, ann, row.id)).toBeNull();
});

it("writes the row into the sub-thread it names", async () => {
  const store = await database();
  const subThreadId = crypto.randomUUID();
  const key = `actions/${ann}/act-1/${crypto.randomUUID()}`;

  await createSubThread(store, { personId: ann, id: subThreadId, title: "Trip", kind: "task" });
  await admitBytes(store.query, ann, key, 3000, 1_000_000);

  expect(await appendOutputRow(store, { ...outputRow(key), subThreadId })).toMatchObject({
    subThreadId,
  });
});
