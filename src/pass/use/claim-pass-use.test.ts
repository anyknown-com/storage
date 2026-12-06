import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { insertPassGrant } from "../grant/insert-pass-grant";
import { markGrantUnresolved } from "../grant/mark-grant-unresolved";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import {
  advanceItem,
  ann,
  authUse,
  bob,
  closePerson,
  cloudflare,
  database,
  goal,
  provisionUse,
  site,
} from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { recipientOf } from "./recipient-of";
import type { PassUseProposal } from "./types";

const bytes = (...values: number[]) => new Uint8Array(values);

const siteClaimed = {
  revision: 1,
  card: { keyId: "k1", iv: bytes(1), sealed: bytes(2) },
  value: { keyId: "k2", iv: bytes(5), sealed: bytes(6) },
};

const fillUse: PassUseProposal = {
  ...authUse,
  actionId: "00000000-0000-0000-0000-0000000000e3",
  kind: "fill",
  arguments: { origin: "https://example.com", tabId: "tab-1" },
};

const setPolicy = ({ query }: Store, policy: string) =>
  query("update pass_item set ai_login_policy = $3 where person_id = $1 and id = $2", [
    ann,
    site,
    policy,
  ]);

const keyOf = (use: PassUseProposal) => ({
  personId: use.personId,
  goalId: use.goalId,
  itemId: use.itemId,
  revision: use.revision,
  field: use.field,
  kind: use.kind,
  recipient: recipientOf(use),
});

describe("claimPassUse", () => {
  it("moves an approved use to sending and returns the sealed bytes of that revision once", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await approvePassUse(store.query, ann, authUse.actionId);

    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({
      use: expect.objectContaining({ actionId: authUse.actionId, state: "sending", with: null }),
      item: siteClaimed,
    });
    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({
      refused: "not-open",
      state: "sending",
    });
  });

  it("returns both items for a provision", async () => {
    const store = await database();

    await proposePassUse(store, provisionUse);
    await approvePassUse(store.query, ann, provisionUse.actionId);

    expect(await claimPassUse(store, ann, goal, provisionUse.actionId)).toMatchObject({
      item: siteClaimed,
      with: {
        revision: 1,
        card: { keyId: "k1", iv: bytes(3), sealed: bytes(4) },
        value: { keyId: "k2", iv: bytes(7), sealed: bytes(8) },
      },
    });
  });

  it("refuses a use whose item or with item changed revision and keeps the row", async () => {
    const store = await database();

    for (const use of [authUse, provisionUse]) {
      await proposePassUse(store, use);
      await approvePassUse(store.query, ann, use.actionId);
    }

    await advanceItem(store, cloudflare);

    expect(await claimPassUse(store, ann, goal, provisionUse.actionId)).toEqual({
      refused: "stale",
    });

    await advanceItem(store, site);

    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({ refused: "stale" });
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("approved");
  });

  it("claims a proposed use that a resolved grant covers", async () => {
    const store = await database();

    for (const use of [authUse, provisionUse]) await proposePassUse(store, use);

    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({
      refused: "not-approved",
    });

    await insertPassGrant(store, keyOf(authUse));

    const { id } = await insertPassGrant(store, keyOf(provisionUse));

    await markGrantUnresolved(store.query, ann, id);

    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toMatchObject({
      item: siteClaimed,
    });
    expect(await claimPassUse(store, ann, goal, provisionUse.actionId)).toEqual({
      refused: "not-approved",
    });
  });

  it("does not claim a GET with an extra header on a grant for the same GET without it", async () => {
    const store = await database();
    const headers = { "notion-version": "2022-06-28" };

    const headed = {
      ...authUse,
      actionId: crypto.randomUUID(),
      arguments: { ...authUse.arguments, headers },
    };

    for (const use of [authUse, headed]) await proposePassUse(store, use);

    await insertPassGrant(store, keyOf(authUse));

    expect(await claimPassUse(store, ann, goal, headed.actionId)).toEqual({
      refused: "not-approved",
    });
    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toMatchObject({
      item: siteClaimed,
    });
  });

  it("does not claim for another person, a missing use or a person being deleted", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await approvePassUse(store.query, ann, authUse.actionId);

    expect(await claimPassUse(store, bob, goal, authUse.actionId)).toEqual({
      refused: "not-approved",
    });

    await closePerson(store, ann);

    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({ refused: "closed" });
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("approved");
  });

  it("claims a fill only on the fill path and never for a self_only item", async () => {
    const store = await database();

    await proposePassUse(store, fillUse);
    await approvePassUse(store.query, ann, fillUse.actionId);

    expect(await claimPassUse(store, ann, goal, fillUse.actionId, "fill")).toEqual({
      refused: "not-approved",
    });

    await setPolicy(store, "ask");

    expect(await claimPassUse(store, ann, goal, fillUse.actionId)).toEqual({
      refused: "not-approved",
    });
    expect(await claimPassUse(store, ann, goal, fillUse.actionId, "fill")).toMatchObject({
      use: { state: "sending", arguments: fillUse.arguments },
      item: siteClaimed,
    });
  });

  it("claims a proposed fill by a grant only for an auto_fill item", async () => {
    const store = await database();

    await setPolicy(store, "ask");
    await proposePassUse(store, fillUse);
    await insertPassGrant(store, keyOf(fillUse));

    expect(await claimPassUse(store, ann, goal, fillUse.actionId, "fill")).toEqual({
      refused: "not-approved",
    });

    await setPolicy(store, "auto_fill");

    expect(await claimPassUse(store, ann, goal, fillUse.actionId, "fill")).toMatchObject({
      item: siteClaimed,
    });
  });
});
