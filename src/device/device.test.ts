import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import { ann, bob, database, macRow } from "./fixture";
import { insertDevice } from "./insert-device";
import { matchDevice } from "./match-device";
import { readDevice } from "./read-device";
import { readDevices } from "./read-devices";
import { removeDevice } from "./remove-device";
import { renameDevice } from "./rename-device";
import { touchDevice } from "./touch-device";
import { writeDeviceExec } from "./write-device-exec";

describe("device", () => {
  it("creates a device with a sealed name and lists it for its person only", async () => {
    const store = await database();
    const id = await insertDevice(store, macRow);

    const stored = {
      id,
      name: "MacBook Pro",
      platform: "mac",
      exec: false,
      createdAt: expect.any(Date),
      seenAt: expect.any(Date),
    };

    expect(await readDevice(store, ann, id)).toEqual(stored);
    expect(await readDevices(store, ann)).toEqual([stored]);
    expect(await readDevices(store, bob)).toEqual([]);
    await expectSealed(store.query, "device");
  });

  it("refuses a platform it does not know", async () => {
    const store = await database();

    await expect(insertDevice(store, { ...macRow, platform: "ios" as "mac" })).rejects.toThrow(
      "device_platform_known",
    );
  });

  it("matches the id with its secret hash only", async () => {
    const store = await database();
    const id = await insertDevice(store, macRow);

    expect(await matchDevice(store, ann, id, "hash-of-secret")).toMatchObject({ id });
    expect(await matchDevice(store, ann, id, "another-hash")).toBeNull();
    expect(await matchDevice(store, bob, id, "hash-of-secret")).toBeNull();
  });

  it("renames, sets exec and touches seen_at", async () => {
    const store = await database();
    const id = await insertDevice(store, macRow);

    await store.query("update device set seen_at = '2020-01-01'");
    await touchDevice(store, ann, id);

    expect(await renameDevice(store, ann, id, "Studio")).toMatchObject({ name: "Studio" });
    expect(await writeDeviceExec(store, ann, id, true)).toMatchObject({ exec: true });
    expect(await renameDevice(store, bob, id, "Mine")).toBeNull();

    const device = await readDevice(store, ann, id);

    expect(device).toMatchObject({ name: "Studio", exec: true });
    expect(device?.seenAt.getFullYear()).toBeGreaterThan(2020);
    await expectSealed(store.query, "device");
  });

  it("removes the device once", async () => {
    const store = await database();
    const id = await insertDevice(store, macRow);

    expect(await removeDevice(store, bob, id)).toBe(false);
    expect(await removeDevice(store, ann, id)).toBe(true);
    expect(await removeDevice(store, ann, id)).toBe(false);
    expect(await readDevice(store, ann, id)).toBeNull();
  });
});
