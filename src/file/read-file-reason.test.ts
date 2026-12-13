import { expect, it } from "vitest";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { markLost } from "./mark-lost";
import { readFile } from "./read-file";
import { readFileReason } from "./read-file-reason";
import { readLostIds } from "./read-lost-ids";
import { readSentFiles } from "./read-sent-files";
import { scrubFile } from "./scrub-file";
import { upsertPurged } from "./upsert-purged";

it("only describes a lost or purged file to its owner and never lists a hidden name", async () => {
  const { query, store } = await database();
  const [id, pending, free, absent] = Array.from({ length: 4 }, () => crypto.randomUUID());

  for (const key of [id, pending, free]) await storeFile(store, newFile(key));

  await attach(query, [id, pending]);
  await markLost(query, ann, id, newFile(id).key);
  await markLost(query, ann, free, newFile(free).key);
  await query("update file set purge_pending = true where person_id = $1 and id = $2", [
    ann,
    pending,
  ]);

  expect(await readFileReason(query, ann, id)).toBe("lost");
  expect(await readFileReason(query, ann, free)).toBe("no-access");
  expect(
    await query("select purged_at from file where person_id = $1 and id = $2", [ann, pending]),
  ).toEqual([{ purged_at: null }]);
  expect(await readFileReason(query, ann, pending)).toBe("deleted");
  expect(await readFileReason(query, bob, pending)).toBe("no-access");
  expect(await readFileReason(query, bob, id)).toBe("no-access");
  expect(await readFileReason(query, bob, absent)).toBe("no-access");
  expect(await readLostIds(query, ann)).toEqual([id]);
  expect(await readLostIds(query, bob)).toEqual([]);
  expect(await readSentFiles(store, ann, null, 10)).toEqual([]);

  await query("update file set lost_at = null where person_id = $1 and id = $2", [ann, id]);
  expect(await readLostIds(query, ann)).toEqual([]);
  expect(await readFile(store, ann, id)).toMatchObject({ id, name: newFile(id).name });

  await markLost(query, ann, id, newFile(id).key);
  await query("update file set purge_pending = true where person_id = $1 and id = $2", [ann, id]);
  expect(await readLostIds(query, ann)).toEqual([]);
  expect(await readFileReason(query, ann, id)).toBe("deleted");

  await scrubFile(query, ann, id);
  await upsertPurged(query, ann, absent);
  expect(await readFileReason(query, ann, id)).toBe("deleted");
  expect(await readFileReason(query, ann, absent)).toBe("deleted");
  expect(await readFileReason(query, bob, id)).toBe("no-access");
  expect(await readFileReason(query, bob, absent)).toBe("no-access");
  expect(await readSentFiles(store, ann, null, 10)).toEqual([]);
});
