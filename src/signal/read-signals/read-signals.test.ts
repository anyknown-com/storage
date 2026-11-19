import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bob, bus, database, orders } from "../apply-signal/fixture";
import { readSignals } from "./read-signals";

describe("readSignals", () => {
  it("returns the person's signals without the sealed token, the hash or deleted ones", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: crypto.randomUUID() });

    await applySignal(store, addOrders, { id: crypto.randomUUID() });
    await applySignal(
      store,
      {
        op: "delete",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: first?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    const signals = await readSignals(store, ann);

    expect(signals.map(({ id }) => id)).toEqual([orders]);
    expect(Object.keys(signals[0] ?? {})).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/hook|secret|iv|keyId/i)]),
    );
    expect(JSON.stringify(signals)).not.toMatch(/"keyId"|"secret"|"iv"|a{64}/);
    expect(signals[0]?.lastReport).toBeNull();
    expect(await readSignals(store, bob)).toEqual([]);
  });

  it("names the outcome and time of the newest report", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });
    await store.query(
      `insert into thread (person_id, seq, id, kind, body) values
         ($1, 2, gen_random_uuid(), 'report', jsonb_build_object('signalId', $2::text, 'outcome', 'quiet')),
         ($1, 3, gen_random_uuid(), 'report', jsonb_build_object('signalId', $2::text, 'outcome', 'told'))`,
      [ann, bus],
    );

    const [signal] = await readSignals(store, ann);

    expect(signal?.lastReport).toMatchObject({ outcome: "told", at: expect.any(String) });
  });
});
