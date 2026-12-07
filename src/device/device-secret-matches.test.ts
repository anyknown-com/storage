import { describe, expect, it } from "vitest";
import { deviceSecretMatches } from "./device-secret-matches";
import { ann, bob, database, macRow } from "./fixture";
import { insertDevice } from "./insert-device";

describe("deviceSecretMatches", () => {
  it("matches only the person, device and secret hash together", async () => {
    const store = await database();
    const id = await insertDevice(store, macRow);
    const unknown = "00000000-0000-0000-0000-0000000000d9";

    expect(await deviceSecretMatches(store.query, ann, id, macRow.secretHash)).toBe(true);
    expect(await deviceSecretMatches(store.query, ann, id, "other-hash")).toBe(false);
    expect(await deviceSecretMatches(store.query, bob, id, macRow.secretHash)).toBe(false);
    expect(await deviceSecretMatches(store.query, ann, unknown, macRow.secretHash)).toBe(false);
  });
});
