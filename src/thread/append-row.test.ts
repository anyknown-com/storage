import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { newFile, storeFile } from "../file/fixture";
import type { Query } from "../query";
import { admitBytes } from "../pending-bytes/admit-bytes";
import { markDeleting } from "../person-plan/mark-deleting";
import { appendRow } from "./append-row";
import { readRows } from "./read-rows";
import type { ThreadRow } from "./row";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const first = "00000000-0000-0000-0000-0000000000a1";
const second = "00000000-0000-0000-0000-0000000000a2";
const third = "00000000-0000-0000-0000-0000000000a3";
const photo = "00000000-0000-0000-0000-0000000000f1";
const report = "00000000-0000-0000-0000-0000000000f2";
const manifestKey = `actions/${ann}/a1/manifest.json`;

async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

function input(personId: string, id: string, text = "hi") {
  return { personId, id, kind: "input" as const, body: { text } };
}

async function storedRow(appended: Promise<ThreadRow | "deleting">) {
  const row = await appended;

  if (row === "deleting") throw new Error("refused while deleting");

  return row;
}

function question(id: string) {
  return {
    personId: ann,
    id,
    kind: "question" as const,
    body: { manifestKey },
    consumes: manifestKey,
  };
}

const intents = (query: Query) =>
  query<{ key: string }>("select key from pending_bytes where person_id = $1", [ann]);

async function inputSeqs(query: Query) {
  return query<{ id: string; inputSeq: number | null }>(
    `select id, input_seq::int as "inputSeq" from file order by person_id, id`,
  );
}

const photoRef = {
  id: photo,
  name: "IMG_2231.heic",
  mediaType: "image/heic",
  size: 3_100_000,
  width: 4032,
  height: 3024,
};

const reportRef = {
  id: report,
  name: "report.pdf",
  mediaType: "application/pdf",
  size: 52_000,
  width: null,
  height: null,
};

async function anotherWriterCommitsFirst(query: Query) {
  const { seq } = await storedRow(appendRow(query, input(ann, crypto.randomUUID())));

  await query("insert into thread (person_id, seq, id, kind, body) values ($1, $2, $3, $4, $5)", [
    ann,
    seq,
    crypto.randomUUID(),
    "input",
    {},
  ]);
}

function racing(query: Query, losses: number): Query {
  let left = losses;

  return async <Row>(sql: string, params?: unknown[]) => {
    if (left > 0 && sql.includes("insert into thread")) {
      left -= 1;
      await anotherWriterCommitsFirst(query);
    }

    return query<Row>(sql, params);
  };
}

describe("appendRow", () => {
  it.each([
    ["a string", "stopped"],
    ["an array", ["one", 2]],
  ])("stores %s body as it was given", async (_, body) => {
    const query = await database();

    expect(await appendRow(query, { personId: ann, id: first, kind: "stop", body })).toMatchObject({
      body,
    });
    expect((await readRows(query, ann, 0)).map((row) => row.body)).toEqual([body]);
  });

  it("stores rows in append order with seq 1, 2, 3", async () => {
    const query = await database();

    await appendRow(query, input(ann, first, "one"));
    await appendRow(query, {
      personId: ann,
      id: second,
      kind: "response",
      runId: third,
      model: "fake",
      body: { text: "two" },
    });
    const row = await storedRow(appendRow(query, input(ann, third, "three")));

    expect(row).toMatchObject({ personId: ann, seq: 3, id: third, kind: "input", itemId: null });
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(
      (await readRows(query, ann, 0)).map(({ seq, kind, runId, model, body }) => ({
        seq,
        kind,
        runId,
        model,
        body,
      })),
    ).toEqual([
      { seq: 1, kind: "input", runId: null, model: null, body: { text: "one" } },
      { seq: 2, kind: "response", runId: third, model: "fake", body: { text: "two" } },
      { seq: 3, kind: "input", runId: null, model: null, body: { text: "three" } },
    ]);
  });

  it("returns the stored row and adds nothing when the id exists", async () => {
    const query = await database();

    const stored = await appendRow(query, input(ann, first, "one"));

    await appendRow(query, input(ann, second));
    const again = await appendRow(query, input(ann, first, "resent"));

    expect(again).toEqual(stored);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("counts seq per person", async () => {
    const query = await database();

    await appendRow(query, input(ann, first));
    await appendRow(query, input(ann, second));
    const row = await storedRow(appendRow(query, input(bob, first)));

    expect(row.seq).toBe(1);
    expect((await readRows(query, bob, 0)).map(({ id }) => id)).toEqual([first]);
  });

  it("retries once when another writer takes the same seq", async () => {
    const query = await database();

    const row = await storedRow(appendRow(racing(query, 1), input(ann, first)));

    expect(row.seq).toBe(2);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("fails the caller when the retry also loses", async () => {
    const query = await database();

    await expect(appendRow(racing(query, 2), input(ann, first))).rejects.toThrow(/thread_pkey/);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).not.toContain(first);
  });

  it("attaches two free files and copies their refs into the body in the given order", async () => {
    const query = await database();

    await appendRow(query, input(ann, first));
    await storeFile(query, newFile(photo));
    await storeFile(query, { ...newFile(report), ...reportRef, key: "k" });
    const row = await appendRow(query, input(ann, second, "look"), [report, photo]);

    expect(row).toMatchObject({ seq: 2, body: { text: "look", files: [reportRef, photoRef] } });
    expect(await inputSeqs(query)).toEqual([
      { id: photo, inputSeq: 2 },
      { id: report, inputSeq: 2 },
    ]);
  });

  it("returns the stored row and changes nothing when an input with files is replayed", async () => {
    const query = await database();

    await storeFile(query, newFile(photo));
    await storeFile(query, newFile(report));
    const stored = await appendRow(query, input(ann, first), [photo]);

    const again = await appendRow(query, input(ann, first, "resent"), [photo]);
    const widened = await appendRow(query, input(ann, first, "resent"), [photo, report]);

    expect(again).toEqual(stored);
    expect(widened).toEqual(stored);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1]);
    expect(await inputSeqs(query)).toEqual([
      { id: photo, inputSeq: 1 },
      { id: report, inputSeq: null },
    ]);
  });

  it("stores nothing and says unknown-file for a foreign, attached or missing file", async () => {
    const query = await database();

    await storeFile(query, newFile(photo));
    await storeFile(query, newFile(report, bob));
    await appendRow(query, input(ann, first), [photo]);

    expect(await appendRow(query, input(ann, second), [report])).toBe("unknown-file");
    expect(await appendRow(query, input(ann, second), [photo])).toBe("unknown-file");
    expect(await appendRow(query, input(ann, second), [third])).toBe("unknown-file");
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([first]);
    expect(await inputSeqs(query)).toEqual([
      { id: photo, inputSeq: 1 },
      { id: report, inputSeq: null },
    ]);
  });

  it("stores no input and says deleting while the person is marked deleting", async () => {
    const query = await database();

    await storeFile(query, newFile(photo));
    await markDeleting(query, ann);

    expect(await appendRow(query, input(ann, first))).toBe("deleting");
    expect(await appendRow(query, input(ann, second), [photo])).toBe("deleting");
    expect(await readRows(query, ann, 0)).toEqual([]);
    expect(await inputSeqs(query)).toEqual([{ id: photo, inputSeq: null }]);
  });

  it("still stores rows that are not input while the person is marked deleting", async () => {
    const query = await database();

    await markDeleting(query, ann);

    const row = await appendRow(query, {
      personId: ann,
      id: first,
      kind: "response",
      runId: second,
      model: "fake",
      body: { text: "done" },
    });

    expect(row).toMatchObject({ seq: 1, kind: "response" });
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([first]);
  });

  it("stores inputs of a person who is not marked when another person is", async () => {
    const query = await database();

    await markDeleting(query, bob);

    expect(await appendRow(query, input(ann, first))).toMatchObject({ seq: 1, kind: "input" });
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([first]);
  });

  it("stores the row and consumes the intent it names in the same statement", async () => {
    const query = await database();

    await admitBytes(query, ann, manifestKey, 3000, 1_000_000);

    expect(await appendRow(query, question(first))).toMatchObject({ seq: 1, kind: "question" });
    expect(await appendRow(query, question(first))).toMatchObject({ seq: 1, kind: "question" });
    expect(await intents(query)).toEqual([]);
  });

  it("stores nothing and says intent-gone when the intent it consumes is gone", async () => {
    const query = await database();

    expect(await appendRow(query, question(first))).toBe("intent-gone");
    expect(await readRows(query, ann, 0)).toEqual([]);
  });
});
