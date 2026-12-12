import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { claimFeedback } from "./claim-feedback";
import { claimMacRelease } from "./claim-mac-release";
import type { FeedbackChange } from "./feedback";
import { finishMacRelease } from "./finish-mac-release";
import { insertFeedback } from "./insert-feedback";
import { readFeedback } from "./read-feedback";
import { readMacRelease } from "./read-mac-release";
import { requestMacRelease } from "./request-mac-release";
import { setFeedbackState } from "./set-feedback-state";

const ann = "00000000-0000-0000-0000-000000000001";
const first = "00000000-0000-0000-0000-0000000000e1";
const second = "00000000-0000-0000-0000-0000000000e2";
const third = "00000000-0000-0000-0000-0000000000e3";

const screen = { mode: "ai", screen: "thread", scope: null, profile: null } as const;

const add = (store: Store, id: string) =>
  insertFeedback(store, {
    personId: ann,
    id,
    text: "按鈕沒反應",
    screen,
    version: "0.8.1",
    build: "61",
  });

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return testStore(query);
}

describe("feedback", () => {
  it("changes the state only from the expected state and seals the text", async () => {
    const store = await database();

    const report: FeedbackChange = {
      state: "ready",
      commit: "abc123",
      pulls: [{ repo: "loop", number: 12, commit: "abc123" }],
      summary: "修好了",
      cause: "A nil view.",
    };

    await add(store, first);

    expect(await setFeedbackState(store, ann, first, "working", report)).toBeNull();
    await setFeedbackState(store, ann, first, "received", { state: "working" });
    expect(await setFeedbackState(store, ann, first, "working", report)).toMatchObject(report);
    await expectSealed(store.query, "feedback");
    expect(await readFeedback(store, first)).toMatchObject({ ...report, text: "按鈕沒反應" });
  });

  it("claims rows that need the Mac and ready rows for a merge, and leaves the others", async () => {
    const store = await database();

    for (const id of [first, second, third]) await add(store, id);
    await store.query(`update feedback set state = 'needs_mac_build' where id = $1`, [first]);
    await store.query(`update feedback set state = 'ready' where id = $1`, [second]);

    const claimed = await claimFeedback(store);

    expect(claimed.map(({ id, state }) => [id, state]).toSorted()).toEqual([
      [first, "building"],
      [second, "merging"],
    ]);
    expect(await claimFeedback(store)).toEqual([]);
    expect((await readFeedback(store, third))?.state).toBe("received");
  });

  it("claims a building row again 60 minutes after its claim, with a new claim time", async () => {
    const store = await database();

    for (const id of [first, second]) await add(store, id);
    await store.query(
      `update feedback set state = 'building', updated_at = now() - $2::interval where id = $1`,
      [first, "61 minutes"],
    );
    await store.query(
      `update feedback set state = 'building', updated_at = now() - $2::interval where id = $1`,
      [second, "59 minutes"],
    );

    const [claimed, ...others] = await claimFeedback(store);

    expect(others).toEqual([]);
    expect(claimed).toMatchObject({ id: first, state: "building" });
    expect(Date.now() - claimed.updatedAt.getTime()).toBeLessThan(60_000);
  });

  it("claims a release only once after a request", async () => {
    const store = await database();

    expect(await claimMacRelease(store)).toBeNull();
    expect(await requestMacRelease(store)).toMatchObject({ state: "requested" });
    expect(await requestMacRelease(store)).toBeNull();
    expect(await claimMacRelease(store)).toMatchObject({ state: "releasing" });
    expect(await claimMacRelease(store)).toBeNull();
    expect(await finishMacRelease(store, { state: "released", version: "0.8.2" })).toMatchObject({
      state: "released",
      lastVersion: "0.8.2",
    });
    expect((await readMacRelease(store)).state).toBe("released");
  });
});
