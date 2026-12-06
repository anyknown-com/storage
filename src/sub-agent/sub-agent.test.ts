import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import { createSubThread } from "../sub-thread/create-sub-thread";
import { ann, bob, database, research, researchRow } from "../sub-thread/fixture";
import { finishSubAgentRun } from "./finish-sub-agent-run";
import { insertSubAgentRun } from "./insert-sub-agent-run";
import { readSubAgentRun } from "./read-sub-agent-run";
import { readSubAgentRuns } from "./read-sub-agent-runs";
import { reconcileStaleSubAgentRuns } from "./reconcile-stale-sub-agent-runs";

const first = "00000000-0000-0000-0000-0000000000d1";
const second = "00000000-0000-0000-0000-0000000000d2";

const run = (id: string, parentSubThreadId?: string) => ({
  personId: ann,
  id,
  title: "Hotels",
  prompt: "Find three hotels in Kyoto",
  parentSubThreadId,
  model: "claude",
  provider: "anthropic",
});

describe("sub-agent run", () => {
  it("inserts a running run with a sealed title and prompt", async () => {
    const store = await database();
    const inserted = await insertSubAgentRun(store, run(first));

    const stored = {
      id: first,
      parentSubThreadId: null,
      parentRunId: null,
      signalId: null,
      title: "Hotels",
      prompt: "Find three hotels in Kyoto",
      status: "running",
      summary: null,
      model: "claude",
      provider: "anthropic",
      actions: 0,
      inputTokens: null,
      outputTokens: null,
      error: null,
      resultSeq: null,
      startedAt: expect.any(Date),
      endedAt: null,
    };

    expect(inserted).toEqual(stored);
    expect(await readSubAgentRun(store, ann, first)).toEqual(stored);
    expect(await readSubAgentRun(store, bob, first)).toBeNull();
    await expectSealed(store.query, "sub_agent_run");
  });

  it("finishes a running run once with a sealed summary", async () => {
    const store = await database();

    await insertSubAgentRun(store, run(first));

    const end = {
      status: "done",
      summary: "Three hotels.",
      actions: 3,
      inputTokens: 120,
      outputTokens: 40,
      resultSeq: 7,
    } as const;

    expect(await finishSubAgentRun(store, ann, first, end)).toMatchObject({
      ...end,
      error: null,
      endedAt: expect.any(Date),
    });
    expect(await finishSubAgentRun(store, ann, first, { status: "stopped" })).toBeNull();
    expect(await readSubAgentRun(store, ann, first)).toMatchObject({ status: "done", actions: 3 });
    await expectSealed(store.query, "sub_agent_run");
  });

  it("lists runs newest first, by parent sub-thread when given", async () => {
    const store = await database();

    await createSubThread(store, researchRow);
    await insertSubAgentRun(store, run(first, research));
    await store.query("update sub_agent_run set started_at = now() - interval '1 minute'");
    await insertSubAgentRun(store, run(second));

    expect((await readSubAgentRuns(store, ann, 10)).map(({ id }) => id)).toEqual([second, first]);
    expect((await readSubAgentRuns(store, ann, 1)).map(({ id }) => id)).toEqual([second]);
    expect((await readSubAgentRuns(store, ann, 10, research)).map(({ id }) => id)).toEqual([first]);
    expect(await readSubAgentRuns(store, bob, 10)).toEqual([]);
  });

  it("ends running runs that are not live as interrupted", async () => {
    const store = await database();

    await insertSubAgentRun(store, run(first));
    await insertSubAgentRun(store, run(second));

    const stale = await reconcileStaleSubAgentRuns(store, ann, [second]);

    expect(stale).toEqual([
      expect.objectContaining({ id: first, status: "error", error: "interrupted" }),
    ]);
    expect(await readSubAgentRun(store, ann, second)).toMatchObject({ status: "running" });
    expect(await reconcileStaleSubAgentRuns(store, ann, [second])).toEqual([]);
  });
});
