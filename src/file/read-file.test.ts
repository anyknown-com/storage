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

  it("reads a purge-pending file as none", async () => {
    const query = await database();

    await insertFile(query, newFile(id));
    await query("update file set purge_pending = true where id = $1", [id]);

    expect(await readFile(query, newFile(id).personId, id)).toBeNull();
  });

  it("reads a file of a deleting person as none", async () => {
    const query = await database();

    await insertFile(query, newFile(id));
    await query("update person set deleting_at = now() where id = $1", [newFile(id).personId]);

    expect(await readFile(query, newFile(id).personId, id)).toBeNull();
  });
});
