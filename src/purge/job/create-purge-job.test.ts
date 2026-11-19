import { describe, expect, it } from "vitest";
import { readPerson } from "../../person-plan/fixture";
import { testStore } from "../../seal/test-store";
import { createPurgeJob } from "./create-purge-job";
import { ann, database, empty, file, fileJob, purgePending } from "./fixture";

const job = "00000000-0000-0000-0000-00000000a001";
const app = "00000000-0000-0000-0000-0000000000b1";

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
});
