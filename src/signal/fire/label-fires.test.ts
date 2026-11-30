import { describe, expect, it } from "vitest";
import { expectSealed } from "../../seal/expect-sealed";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { addOrders, ann, database, insertFire, orders } from "../apply-signal/fixture";
import { labelFires } from "./label-fires";
import { missTopics } from "./miss-topics";

const topicsOf = async (store: Awaited<ReturnType<typeof database>>) =>
  (await readRows(store, ann, 0))
    .filter(({ kind }) => kind === "fire")
    .map(({ body }) => (body as { topics?: string[] }).topics);

describe("labelFires", () => {
  it("writes sealed topics once and keeps the first labels", async () => {
    const store = await database();

    await applySignal(store, addOrders, { id: crypto.randomUUID() });

    const first = await insertFire(store, orders, "hook");
    const second = await insertFire(store, orders, "hook");

    await labelFires(store, ann, [{ id: first, topics: ["travel"] }]);

    expect(await topicsOf(store)).toEqual([["travel"], undefined]);

    await labelFires(store, ann, [
      { id: first, topics: ["work"] },
      { id: second, topics: [] },
    ]);

    expect(await topicsOf(store)).toEqual([["travel"], []]);
    expect((await readRows(store, ann, 0)).find(({ id }) => id === first)?.body).toMatchObject({
      signalId: orders,
      cause: "hook",
      topics: ["travel"],
    });
    await expectSealed(store.query, "thread");
  });

  it("counts misses and writes no topics at the limit, only where topics are absent", async () => {
    const store = await database();

    await applySignal(store, addOrders, { id: crypto.randomUUID() });

    const labeled = await insertFire(store, orders, "hook");
    const missed = await insertFire(store, orders, "hook");

    await labelFires(store, ann, [{ id: labeled, topics: ["travel"] }]);
    await missTopics(store, ann, [labeled, missed], 3);
    await missTopics(store, ann, [labeled, missed], 3);

    expect(await topicsOf(store)).toEqual([["travel"], undefined]);

    await missTopics(store, ann, [labeled, missed], 3);

    expect(await topicsOf(store)).toEqual([["travel"], []]);
    expect((await readRows(store, ann, 0)).find(({ id }) => id === missed)?.body).toMatchObject({
      cause: "hook",
      topicMisses: 3,
    });
    await expectSealed(store.query, "thread");
  });
});
