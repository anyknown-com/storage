import { describe, expect, it } from "vitest";
import { readPerson } from "../../person-plan/fixture";
import type { Query } from "../../query";
import { testStore } from "../../seal/test-store";
import { createPurgeJob } from "./create-purge-job";
import { ann, database, empty, file, fileJob, purgePending } from "./fixture";

const job = "00000000-0000-0000-0000-00000000a001";
const app = "00000000-0000-0000-0000-0000000000b1";
const bob = "00000000-0000-0000-0000-000000000002";

const catalog = (query: Query) =>
  query(`select person_id as "personId", epoch::int as epoch, id,
      (select count(*)::int from history_member m where m.person_id = a.person_id) as members
    from history_archive a order by person_id, epoch, id`);

async function archive(query: Query, personId: string, epoch: number, id: string) {
  await query(
    `insert into history_archive (person_id, epoch, id, at_ms, kind) values ($1, $2, $3, 1, 'keep')`,
    [personId, epoch, id],
  );
  await query(
    `insert into history_member (person_id, epoch, id, ordinal, entry_id) values ($1, $2, $3, 0, 'e-1')`,
    [personId, epoch, id],
  );
}

describe("createPurgeJob", () => {
  it("returns the first job when the same id comes again, and marks nothing more", async () => {
    const query = await database();

    await query(
      `insert into app (id, person_id, slug, title, version) values ($1, $2, 'notes', 'Notes', 1)`,
      [app, ann],
    );

    const first = await createPurgeJob(query, fileJob(job));

    expect(first).toMatchObject({ ...fileJob(job), step: 0, state: "open", attempts: 0 });
    expect(
      await createPurgeJob(query, {
        personId: ann,
        id: job,
        what: "app",
        target: app,
        inventory: empty,
      }),
    ).toEqual(first);
    expect(await query("select id from purge_job")).toEqual([{ id: job }]);
    expect(await purgePending(query, "app", app)).toBe(false);
  });

  it("marks the target purge-pending in the same statement", async () => {
    const query = await database();

    expect(await purgePending(query, "file", file)).toBe(false);

    await createPurgeJob(query, fileJob(job));

    expect(await purgePending(query, "file", file)).toBe(true);
  });

  it("marks the person deleting for an account job", async () => {
    const query = await database();

    await createPurgeJob(query, {
      personId: ann,
      id: job,
      what: "account",
      target: ann,
      inventory: empty,
    });

    expect((await readPerson(await testStore(query))).deletingAt).toBeInstanceOf(Date);
    expect(await purgePending(query, "file", file)).toBe(false);
  });

  it("epoch bump erases only this person's old catalog once", async () => {
    const query = await database();

    await query("insert into person (id, email) values ($1, $2)", [bob, "bob@example.com"]);
    await archive(query, ann, 0, "c-old");
    await archive(query, bob, 0, "c-bob");

    await createPurgeJob(query, fileJob(job));

    expect(await catalog(query)).toEqual([{ personId: bob, epoch: 0, id: "c-bob", members: 1 }]);

    await archive(query, ann, 1, "c-new");
    await createPurgeJob(query, fileJob(job));

    expect(await catalog(query)).toEqual([
      { personId: ann, epoch: 1, id: "c-new", members: 1 },
      { personId: bob, epoch: 0, id: "c-bob", members: 1 },
    ]);
  });
});
