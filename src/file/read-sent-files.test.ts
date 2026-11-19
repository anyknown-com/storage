import { describe, expect, it } from "vitest";
import { ann, attach, database, newFile, storeFile } from "./fixture";
import { readSentFiles } from "./read-sent-files";

const ids = [1, 2, 3, 4, 5].map((n) => `00000000-0000-0000-0000-0000000000f${n}`);

describe("readSentFiles", () => {
  it("pages sent files newest first by before, without free files", async () => {
    const { query, store } = await database();

    for (const id of ids) await storeFile(store, newFile(id));

    await attach(query, 1, [ids[0]]);
    await attach(query, 2, [ids[1], ids[2]]);
    await attach(query, 3, [ids[3]]);

    const first = await readSentFiles(store, ann, null, 2);

    expect(first.map((file) => [file.inputSeq, file.id])).toEqual([
      [3, ids[3]],
      [2, ids[1]],
    ]);

    const rest = await readSentFiles(store, ann, first[1], 10);

    expect(rest.map((file) => [file.inputSeq, file.id])).toEqual([
      [2, ids[2]],
      [1, ids[0]],
    ]);
  });
});
