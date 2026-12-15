import { expect, it } from "vitest";
import { passRole, withLoopRoles } from "../move/loop-roles";
import { ann, bob, passDatabase } from "../pass/grant/fixture";
import {
  addPasskeyDevice,
  bootstrapPasskeyVault,
  putPasskeyRecord,
  readPasskeyRecord,
  readPasskeyVault,
} from "./vault";

const p256 = (fill: number) => Uint8Array.of(4, ...new Uint8Array(64).fill(fill));

async function fixture() {
  const { query } = await passDatabase();
  const accountScope = "https://test.invalid";

  const root = {
    accountScope,
    deviceId: crypto.randomUUID(),
    signingKey: p256(1),
    wrappingKey: p256(2),
  };

  const join = {
    accountScope,
    keyEpoch: 1,
    issuerId: root.deviceId,
    deviceId: crypto.randomUUID(),
    signingKey: p256(3),
    wrappingKey: p256(4),
    joinAuthorization: Uint8Array.of(1),
  };

  const write = {
    recordId: crypto.randomUUID(),
    baseRevision: 0,
    keyEpoch: 1,
    writerId: join.deviceId,
    envelope: Uint8Array.of(1, 2, 3),
    tombstone: false,
    signature: new Uint8Array(64),
  };

  await withLoopRoles(query);
  await query(`set role ${passRole}`);

  return { query, root, join, write };
}

it("bootstraps one root and only joins in the current vault epoch", async () => {
  const { query, root, join } = await fixture();

  await expect(bootstrapPasskeyVault(query, ann, root)).resolves.toBe(true);
  await expect(
    bootstrapPasskeyVault(query, ann, { ...root, deviceId: join.deviceId }),
  ).resolves.toBe(false);
  await expect(readPasskeyVault(query, ann)).resolves.toMatchObject({
    rootDeviceId: root.deviceId,
    keyEpoch: 1,
  });
  await expect(addPasskeyDevice(query, ann, { ...join, keyEpoch: 2 })).resolves.toBe(false);
  await expect(addPasskeyDevice(query, ann, join)).resolves.toBe(true);
  await query("reset role");
});

it("writes revision one on create and requires exactly the current revision to advance", async () => {
  const { query, root, join, write } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await addPasskeyDevice(query, ann, join);
  await expect(putPasskeyRecord(query, ann, { ...write, baseRevision: 1 })).resolves.toBeNull();
  await expect(putPasskeyRecord(query, ann, write)).resolves.toBe(1);
  await expect(putPasskeyRecord(query, ann, write)).resolves.toBeNull();
  await expect(putPasskeyRecord(query, ann, { ...write, baseRevision: 1 })).resolves.toBe(2);
  await expect(putPasskeyRecord(query, ann, { ...write, baseRevision: 1 })).resolves.toBeNull();
  await expect(readPasskeyRecord(query, bob, root.deviceId, write.recordId)).resolves.toBeNull();
  await expect(readPasskeyRecord(query, ann, root.deviceId, write.recordId)).resolves.toMatchObject(
    { revision: 2 },
  );

  await query("reset role");
});

it("refuses a revoked writer even with the exact base revision and won't reveal the record to that device", async () => {
  const { query, root, join, write } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await addPasskeyDevice(query, ann, join);
  await putPasskeyRecord(query, ann, write);
  await query("reset role");
  await query(
    "update passkey_device set revoked_at = now() where person_id = $1 and device_id = $2",
    [ann, join.deviceId],
  );
  await query(`set role ${passRole}`);
  await expect(putPasskeyRecord(query, ann, { ...write, baseRevision: 1 })).resolves.toBeNull();
  await expect(readPasskeyRecord(query, ann, join.deviceId, write.recordId)).resolves.toBeNull();
  await expect(readPasskeyRecord(query, ann, root.deviceId, write.recordId)).resolves.toMatchObject(
    { revision: 1 },
  );
  await query("reset role");
});

it("cannot resurrect a tombstoned record with the exact base revision", async () => {
  const { query, root, write } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await expect(putPasskeyRecord(query, ann, { ...write, writerId: root.deviceId })).resolves.toBe(
    1,
  );
  await expect(
    putPasskeyRecord(query, ann, {
      ...write,
      writerId: root.deviceId,
      baseRevision: 1,
      envelope: null,
      tombstone: true,
    }),
  ).resolves.toBe(2);
  await expect(
    putPasskeyRecord(query, ann, {
      ...write,
      writerId: root.deviceId,
      baseRevision: 2,
    }),
  ).resolves.toBeNull();
  await query("reset role");
});
