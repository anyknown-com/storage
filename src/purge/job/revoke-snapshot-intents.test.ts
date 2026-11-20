import { describe, expect, it } from "vitest";
import { createPurgeJob } from "./create-purge-job";
import { dropRevokedUpload } from "./drop-revoked-upload";
import { ann, database, empty } from "./fixture";
import { revokeSnapshotIntents } from "./revoke-snapshot-intents";

const job = "00000000-0000-0000-0000-00000000a001";
const app = "00000000-0000-0000-0000-0000000000b1";

const searchKey = (attempt: string) => `${ann}/search/${attempt}`;

async function withIntents() {
  const query = await database();

  await query(
    `insert into pending_bytes (person_id, key, bytes, upload_id) values
      ($1, $2, 1, 'u1'), ($1, $3, 1, null), ($1, $4, 1, 'u3')`,
    [ann, searchKey("a1"), searchKey("a2"), `${ann}/f1/a1`],
  );
  await createPurgeJob(query, {
    personId: ann,
    id: job,
    what: "app",
    target: app,
    inventory: empty,
  });

  return query;
}

const keys = async (query: Awaited<ReturnType<typeof database>>) =>
  (await query<{ key: string }>("select key from pending_bytes order by key")).map(
    ({ key }) => key,
  );

describe("revokeSnapshotIntents", () => {
  it("removes every snapshot intent and keeps each upload id in the open job until it is dropped", async () => {
    const query = await withIntents();

    expect(await revokeSnapshotIntents(query, ann, job)).toEqual([
      { key: searchKey("a1"), uploadId: "u1" },
    ]);
    expect(await keys(query)).toEqual([`${ann}/f1/a1`]);
    expect(await revokeSnapshotIntents(query, ann, job)).toEqual([
      { key: searchKey("a1"), uploadId: "u1" },
    ]);

    await dropRevokedUpload(query, ann, job, "u1");

    expect(await revokeSnapshotIntents(query, ann, job)).toEqual([]);
  });

  it("revokes nothing without an open job", async () => {
    const query = await withIntents();

    await query("update purge_job set state = 'done'");

    expect(await revokeSnapshotIntents(query, ann, job)).toEqual([]);
    expect(await keys(query)).toHaveLength(3);
  });
});
