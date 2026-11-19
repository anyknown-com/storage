import { describe, expect, it } from "vitest";
import { ann, database, day } from "./fixture";
import { reserveVoice } from "./reserve-voice";

const balances = "select kind, amount from voice_use order by kind";

describe("reserveVoice", () => {
  it("refuses a first reservation over the cap without creating a row", async () => {
    const query = await database();

    expect(await reserveVoice(query, ann, day, "openai", 61, 60)).toBeNull();
    expect(await query(balances)).toEqual([]);
  });

  it("accepts a reservation at the cap and leaves it unchanged on refusal", async () => {
    const query = await database();

    await reserveVoice(query, ann, day, "openai", 40, 60);
    expect(await reserveVoice(query, ann, day, "openai", 20, 60)).toEqual({
      personId: ann,
      day,
      kind: "openai",
      amount: 20,
    });
    expect(await reserveVoice(query, ann, day, "openai", 1, 60)).toBeNull();
    expect(await query(balances)).toEqual([{ kind: "openai", amount: 60 }]);
  });

  it("never passes the cap with two reservations at once", async () => {
    const query = await database();

    const reserved = await Promise.all([
      reserveVoice(query, ann, day, "openai", 40, 60),
      reserveVoice(query, ann, day, "openai", 40, 60),
    ]);

    expect(reserved.filter(Boolean)).toHaveLength(1);
    expect(await query(balances)).toEqual([{ kind: "openai", amount: 40 }]);
  });

  it("counts polish calls separately from each provider's seconds", async () => {
    const query = await database();

    await reserveVoice(query, ann, day, "openai", 60, 60);
    await reserveVoice(query, ann, day, "nova", 120, 120);
    expect(await reserveVoice(query, ann, day, "polish", 1, 1)).not.toBeNull();
    expect(await reserveVoice(query, ann, day, "polish", 1, 1)).toBeNull();
    expect(await query(balances)).toEqual([
      { kind: "nova", amount: 120 },
      { kind: "openai", amount: 60 },
      { kind: "polish", amount: 1 },
    ]);
  });
});
