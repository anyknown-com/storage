import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { markDeleting } from "./mark-deleting";

describe("markDeleting", () => {
  it("sets the deleting mark", async () => {
    const store = await database();

    await markDeleting(store, ann);

    expect((await readPerson(store)).deletingAt).toBeInstanceOf(Date);
  });

  it("keeps the first mark", async () => {
    const store = await database();

    await markDeleting(store, ann);

    const first = (await readPerson(store)).deletingAt;

    await markDeleting(store, ann);

    expect((await readPerson(store)).deletingAt).toEqual(first);
  });
});
