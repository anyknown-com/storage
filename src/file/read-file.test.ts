import { describe, expect, it } from "vitest";
import { applyMemory } from "../memory/apply-memory/apply-memory";
import { bus, note } from "../memory/apply-memory/fixture";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { readFile } from "./read-file";
import { readFileDetail } from "./read-file-reason";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("readFile", () => {
  it("reads a file of its person only", async () => {
    const { store } = await database();
    const file = await storeFile(store, newFile(id));

    expect(await readFile(store, newFile(id).personId, id)).toEqual(file);
    expect(await readFile(store, bob, id)).toBeNull();
  });

  it("requires an owned input or a retained memory link for file detail, even after repair", async () => {
    const { store, query } = await database();
    const file = await storeFile(store, newFile(id));
    const detail = (personId = ann) => readFileDetail(store, personId, id);

    await storeFile(store, newFile(id, bob));
    expect(await detail()).toBe("no-access");
    expect(await readFile(store, ann, id)).toEqual(file);

    await applyMemory(
      store,
      {
        action: "add",
        personId: ann,
        by: "person",
        memory: note(bus, { scopeId: null, fromSeq: null }),
        files: [{ fileId: id, kind: "reference" }],
      },
      { id: crypto.randomUUID() },
    );
    expect(await detail()).toEqual(file);
    expect(await detail(bob)).toBe("no-access");

    await query("update file set lost_at = now() where person_id = $1 and id = $2", [ann, id]);
    expect(await detail()).toBe("lost");
    await query("update file set lost_at = null where person_id = $1 and id = $2", [ann, id]);
    expect(await detail()).toEqual(file);

    await query("update memory set state = 'deleted' where person_id = $1 and id = $2", [ann, bus]);
    expect(await detail()).toEqual(file);
    await query("update memory set purge_pending = true where person_id = $1 and id = $2", [
      ann,
      bus,
    ]);
    expect(await detail()).toBe("no-access");

    await query("update memory set purge_pending = false where person_id = $1 and id = $2", [
      ann,
      bus,
    ]);
    await query("delete from memory_file where person_id = $1 and file_id = $2", [ann, id]);
    expect(await detail()).toBe("no-access");
    await attach(query, [id]);
    expect(await detail()).toMatchObject({ id, inputSeq: expect.any(Number) });
    await query("update file set purge_pending = true where person_id = $1 and id = $2", [ann, id]);
    expect(await detail()).toBe("deleted");
  });

  it("reads a purge-pending file as none", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update file set purge_pending = true where id = $1", [id]);

    expect(await readFile(store, newFile(id).personId, id)).toBeNull();
  });

  it("reads a file of a deleting person as none", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update person set deleting_at = now() where id = $1", [newFile(id).personId]);

    expect(await readFile(store, newFile(id).personId, id)).toBeNull();
  });
});
