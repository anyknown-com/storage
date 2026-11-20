import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { appendRow } from "../../thread/append-row";
import type { ThreadKind } from "../../thread/row";
import { ann, bob, database } from "../apply-memory/fixture";
import { readSearchTexts } from "./read-search-texts";

const megabyte = 2 ** 20;

async function row(store: Store, personId: string, kind: ThreadKind, text: string) {
  await appendRow(store, { personId, id: crypto.randomUUID(), kind, body: { text } });
}

describe("readSearchTexts", () => {
  it("opens the input, response and result rows of the person between the seqs, oldest first", async () => {
    const store = await database();

    await row(store, ann, "response", "好，公車看 307");
    await row(store, ann, "result", "查了 306 的時刻");
    await row(store, ann, "question", "公車？");
    await row(store, ann, "response", "今天天氣");
    await row(store, bob, "input", "公車");

    const texts = async (personId: string, afterSeq: number, untilSeq: number | null) =>
      (await readSearchTexts(store, personId, afterSeq, untilSeq, megabyte)).map(
        ({ seq, kind, body }) => ({ seq, kind, body }),
      );

    expect(await texts(ann, 1, 4)).toEqual([
      { seq: 3, kind: "response", body: { text: "好，公車看 307" } },
      { seq: 4, kind: "result", body: { text: "查了 306 的時刻" } },
    ]);
    expect(await texts(ann, 4, null)).toEqual([
      { seq: 6, kind: "response", body: { text: "今天天氣" } },
    ]);
    expect(await texts(bob, 0, null)).toEqual([{ seq: 1, kind: "input", body: { text: "公車" } }]);
  });

  it("selects only the sealed token that holds the text, never the clear or walked fields", async () => {
    const store = await database();

    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "response",
      body: { text: "公車", upTo: 1, read: { opened: [], context: "早安" } },
    });

    const read = await readSearchTexts(store, ann, 0, null, megabyte);

    expect(read.at(-1)?.body).toEqual({ text: "公車" });
  });

  it("reads rows up to the stored bytes, and one row when it alone is larger", async () => {
    const store = await database();

    await row(store, ann, "response", "好，公車看 307");
    await row(store, ann, "result", "查了 306 的時刻");
    await row(store, ann, "response", "今天天氣");

    const [{ bytes }] = await store.query<{ bytes: number }>(
      `select sum(octet_length(body::text))::int as bytes from thread
       where person_id = $1 and seq in (3, 4)`,
      [ann],
    );

    const seqs = async (limit: number) =>
      (await readSearchTexts(store, ann, 2, null, limit)).map(({ seq }) => seq);

    expect(await seqs(bytes)).toEqual([3, 4]);
    expect(await seqs(bytes - 1)).toEqual([3]);
    expect(await seqs(1)).toEqual([3]);
  });
});
