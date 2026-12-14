import { describe, expect, it } from "vitest";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { readFile } from "./read-file";
import { renameFile } from "./rename-file";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("renameFile", () => {
  it("keeps an upload unchanged when Files cannot return it, then renames it once sent", async () => {
    const { query, store } = await database();
    const file = await storeFile(store, newFile(id));

    expect(await renameFile(store, ann, id, "beach.heic", "sent")).toBe(false);
    expect(await readFile(store, ann, id)).toEqual(file);

    await attach(query, [id]);
    expect(await renameFile(store, ann, id, "beach.heic", "sent")).toBe(true);
    expect(await readFile(store, ann, id)).toMatchObject({ name: "beach.heic" });
  });

  it("changes the name that read returns", async () => {
    const { store } = await database();
    const file = await storeFile(store, newFile(id));

    expect(await renameFile(store, ann, id, "beach.heic")).toBe(true);
    expect(await readFile(store, ann, id)).toEqual({ ...file, name: "beach.heic" });
  });

  it("changes nothing for a file of another person or a deleted file", async () => {
    const { query, store } = await database();
    const file = await storeFile(store, newFile(id));

    expect(await renameFile(store, bob, id, "beach.heic")).toBe(false);
    expect(await readFile(store, ann, id)).toEqual(file);

    const sealed = await query(
      "update file set purge_pending = true where id = $1 returning name",
      [id],
    );

    expect(await renameFile(store, ann, id, "beach.heic")).toBe(false);
    expect(await query("select name from file where id = $1", [id])).toEqual(sealed);
  });
});
