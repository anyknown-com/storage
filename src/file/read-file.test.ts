import { describe, expect, it } from "vitest";
import { bob, database, newFile } from "./fixture";
import { insertFile } from "./insert-file";
import { readFile } from "./read-file";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("readFile", () => {
  it("reads a file of its person only", async () => {
    const query = await database();
    const { file } = await insertFile(query, newFile(id));

    expect(await readFile(query, newFile(id).personId, id)).toEqual(file);
    expect(await readFile(query, bob, id)).toBeNull();
  });
});
