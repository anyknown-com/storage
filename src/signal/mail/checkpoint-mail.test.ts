import { describe, expect, it } from "vitest";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { ann, busSignal, database } from "../apply-signal/fixture";
import type { SignalChange } from "../signal";
import { checkpointMail } from "./checkpoint-mail";

const jason = "00000000-0000-0000-0000-0000000000d3";

const base = { historyId: "100", seenAt: "2026-11-19T01:00:00.000Z" };

const cursor = { historyId: "140", seenAt: "2026-11-19T01:02:00.000Z" };

const addJason: SignalChange = {
  op: "add",
  personId: ann,
  by: "ai",
  hook: null,
  signal: busSignal({
    id: jason,
    kind: "mail",
    title: "收到 Jason 的信",
    summary: "擬回覆，寄出前先問你",
    instruction: "收到 Jason 的信就擬回覆，寄出前先問你。",
    spec: { kind: "mail", from: ["jason@example.com"], subject: [] },
  }),
  nextAt: new Date("2026-11-19T01:02:00Z"),
  cursor: base,
};

function mailFire(id: string, message: string) {
  return {
    id,
    body: {
      cause: "mail" as const,
      at: "2026-11-19T01:01:00.000Z",
      mail: { id: message, from: "jason@example.com", subject: "週四", date: "Thu" },
    },
  };
}

const first = mailFire("00000000-0000-0000-0000-0000000000f1", "m1");

const second = mailFire("00000000-0000-0000-0000-0000000000f2", "m2");

describe("checkpointMail", () => {
  it("stores every fire of the poll and the cursor, each fire once", async () => {
    const store = await database();

    await applySignal(store, addJason, { id: crypto.randomUUID() });

    const nextAt = new Date("2026-11-19T01:04:00Z");

    const stored = await checkpointMail(
      store,
      [first, second, first],
      { personId: ann, id: jason },
      base,
      cursor,
      nextAt,
    );

    expect(stored?.fires.map(({ id, seq }) => [id, seq])).toEqual([
      [first.id, 2],
      [second.id, 3],
    ]);
    expect(stored?.fires[0]?.body).toMatchObject({ signalId: jason, mail: { id: "m1" } });
    expect(stored?.signal).toMatchObject({ cursor, nextAt });

    const later = { historyId: "150", seenAt: "2026-11-19T01:04:00.000Z" };

    const again = await checkpointMail(
      store,
      [second],
      { personId: ann, id: jason },
      cursor,
      later,
      nextAt,
    );

    expect(again?.fires).toEqual([]);
    expect(again?.signal.cursor).toEqual(later);
  });

  it("stores no fire and no cursor on a stale base cursor", async () => {
    const store = await database();

    await applySignal(store, addJason, { id: crypto.randomUUID() });
    await checkpointMail(store, [], { personId: ann, id: jason }, base, cursor, null);

    const stale = await checkpointMail(
      store,
      [first],
      { personId: ann, id: jason },
      base,
      { historyId: "999", seenAt: "2026-11-19T01:09:00.000Z" },
      null,
    );

    expect(stale).toBeNull();
    expect((await readRows(store, ann, 0)).map(({ kind }) => kind)).toEqual(["signal"]);

    const [signal] = await store.query<{ cursor: unknown }>(
      "select cursor from signal where id = $1",
      [jason],
    );

    expect(signal?.cursor).toEqual(cursor);
  });
});
