import { describe, expect, it } from "vitest";
import { ann, bob, database, goal, macRow } from "../device/fixture";
import { insertDevice } from "../device/insert-device";
import { readEnvironment } from "./read-environment";
import { readEnvironments } from "./read-environments";
import { resetEnvironments } from "./reset-environments";
import { writeEnvironment } from "./write-environment";

describe("environment", () => {
  it("reads null when the scope has no row", async () => {
    const store = await database();

    expect(await readEnvironment(store, ann, goal)).toBeNull();
    expect(await readEnvironments(store, ann)).toEqual([]);
  });

  it("sets the target and bumps version on every set", async () => {
    const store = await database();
    const device = await insertDevice(store, macRow);

    expect(await writeEnvironment(store, ann, goal, device)).toEqual({
      scope: goal,
      target: device,
      version: 1,
    });
    expect(await writeEnvironment(store, ann, goal, "cloud")).toEqual({
      scope: goal,
      target: "cloud",
      version: 2,
    });
    expect(await readEnvironment(store, ann, goal)).toEqual({
      scope: goal,
      target: "cloud",
      version: 2,
    });
    expect(await readEnvironment(store, bob, goal)).toBeNull();
  });

  it("resets to cloud only the rows that target the device", async () => {
    const store = await database();
    const device = await insertDevice(store, macRow);
    const kept = await insertDevice(store, { ...macRow, name: "Studio" });

    await writeEnvironment(store, ann, goal, device);
    await writeEnvironment(store, ann, "none", kept);

    expect(await resetEnvironments(store, ann, device)).toEqual([
      { scope: goal, target: "cloud", version: 2 },
    ]);
    expect(await readEnvironments(store, ann)).toEqual([
      { scope: goal, target: "cloud", version: 2 },
      { scope: "none", target: kept, version: 1 },
    ]);
  });
});
