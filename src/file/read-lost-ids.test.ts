import { describe, expect, it } from "vitest";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { markLost } from "./mark-lost";
import { readLostIds } from "./read-lost-ids";
import { scrubFile } from "./scrub-file";

const lost = "00000000-0000-0000-0000-0000000000f1";
const live = "00000000-0000-0000-0000-0000000000f2";
const purged = "00000000-0000-0000-0000-0000000000f3";

describe("readLostIds", () => {
  it("reads the lost files of its person only, and not a purged one", async () => {
    const { query, store } = await database();

    for (const id of [lost, live, purged]) await storeFile(store, newFile(id));

    await storeFile(store, newFile(lost, bob));
    await attach(query, [lost, live, purged]);

    for (const id of [lost, purged]) await markLost(query, ann, id, newFile(id).key);

    await scrubFile(query, ann, purged);

    expect(await readLostIds(query, ann)).toEqual([lost]);
    expect(await readLostIds(query, bob)).toEqual([]);
  });
});
