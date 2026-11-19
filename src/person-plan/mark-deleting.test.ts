import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { markDeleting } from "./mark-deleting";

describe("markDeleting", () => {
  it("sets the deleting mark", async () => {
    const query = await database();

    await markDeleting(query, ann);

    expect((await readPerson(query)).deletingAt).toBeInstanceOf(Date);
  });

  it("keeps the first mark", async () => {
    const query = await database();

    await markDeleting(query, ann);

    const first = (await readPerson(query)).deletingAt;

    await markDeleting(query, ann);

    expect((await readPerson(query)).deletingAt).toEqual(first);
  });
});
