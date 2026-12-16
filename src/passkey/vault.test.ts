import { expect, it } from "vitest";
import { passRole, withLoopRoles } from "../move/loop-roles";
import { ann, bob, passDatabase } from "../pass/grant/fixture";
import type { Query } from "../query";
import {
  addPasskeyDevice,
  bootstrapPasskeyVault,
  putPasskeyRecord,
  readPasskeyDevices,
  readPasskeyRecord,
  readPasskeyRecords,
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
    wrappingProof: new Uint8Array(64).fill(7),
  };

  const join = {
    accountScope,
    keyEpoch: 1,
    issuerId: root.deviceId,
    deviceId: crypto.randomUUID(),
    signingKey: p256(3),
    wrappingKey: p256(4),
    wrappingProof: new Uint8Array(64).fill(8),
    joinAuthorization: Uint8Array.of(1),
    vouchedByIssuer: new Uint8Array(64).fill(5),
    vouchesForIssuer: new Uint8Array(64).fill(6),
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
  await expect(putPasskeyRecord(query, ann, { ...write, baseRevision: 3 })).resolves.toBeNull();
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

it("refuses a write in a key epoch other than the vault's", async () => {
  const { query, root, write } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await expect(
    putPasskeyRecord(query, ann, { ...write, writerId: root.deviceId, keyEpoch: 2 }),
  ).resolves.toBeNull();
  await expect(putPasskeyRecord(query, ann, { ...write, writerId: root.deviceId })).resolves.toBe(
    1,
  );
  await query("reset role");
});

it("never writes across people", async () => {
  const { query, root, write } = await fixture();
  const other = { ...root, deviceId: crypto.randomUUID() };

  await bootstrapPasskeyVault(query, ann, root);
  await bootstrapPasskeyVault(query, bob, other);
  await putPasskeyRecord(query, ann, { ...write, writerId: root.deviceId });
  await expect(
    putPasskeyRecord(query, bob, { ...write, writerId: other.deviceId, baseRevision: 1 }),
  ).resolves.toBeNull();
  await expect(
    putPasskeyRecord(query, bob, { ...write, writerId: root.deviceId }),
  ).resolves.toBeNull();
  await expect(readPasskeyRecord(query, ann, root.deviceId, write.recordId)).resolves.toMatchObject(
    { revision: 1, writerId: root.deviceId },
  );
  await query("reset role");
});

it("joins only through a live issuer of the same person", async () => {
  const { query, root, join } = await fixture();
  const other = { ...root, deviceId: crypto.randomUUID() };

  await bootstrapPasskeyVault(query, ann, root);
  await bootstrapPasskeyVault(query, bob, other);
  await expect(addPasskeyDevice(query, ann, { ...join, issuerId: other.deviceId })).resolves.toBe(
    false,
  );
  await query("reset role");
  await query(
    "update passkey_device set revoked_at = now() where person_id = $1 and device_id = $2",
    [ann, root.deviceId],
  );
  await query(`set role ${passRole}`);
  await expect(addPasskeyDevice(query, ann, join)).resolves.toBe(false);
  await query("reset role");
});

it("refuses a device whose signing and wrapping keys are equal", async () => {
  const { query, root } = await fixture();

  await expect(
    bootstrapPasskeyVault(query, ann, { ...root, wrappingKey: root.signingKey }),
  ).rejects.toThrow(/violates check constraint/);
  await query("reset role");
});

it("refuses a device that names itself as issuer", async () => {
  const { query, root } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await query("reset role");

  const deviceId = crypto.randomUUID();

  await expect(
    query(
      `insert into passkey_device
         (person_id, device_id, signing_key, wrapping_key, wrapping_proof, issuer_id,
          join_authorization, joined_epoch, vouched_by_issuer, vouches_for_issuer)
       values ($1, $2, $3, $4, $5, $2, '\\x01', 1, $5, $5)`,
      [ann, deviceId, p256(5), p256(6), new Uint8Array(64)],
    ),
  ).rejects.toThrow(/violates check constraint/);
});

it("refuses a joined device without both statements and its join epoch", async () => {
  const { query, root, join } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await query("reset role");

  const sig = new Uint8Array(64);

  for (const [epoch, byIssuer, forIssuer] of [
    [null, sig, sig],
    [1, null, sig],
    [1, sig, null],
  ])
    await expect(
      query(
        `insert into passkey_device
           (person_id, device_id, signing_key, wrapping_key, wrapping_proof, issuer_id,
            join_authorization, joined_epoch, vouched_by_issuer, vouches_for_issuer)
         values ($1, $2, $3, $4, $9, $5, '\\x01', $6, $7, $8)`,
        [
          ann,
          join.deviceId,
          join.signingKey,
          join.wrappingKey,
          root.deviceId,
          epoch,
          byIssuer,
          forIssuer,
          sig,
        ],
      ),
    ).rejects.toThrow(/violates check constraint/);
});

it("stops joining at 100 devices of a person, revoked ones included", async () => {
  const { query, root, join } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await query("reset role");
  await query(
    `insert into passkey_device
       (person_id, device_id, signing_key, wrapping_key, wrapping_proof, issuer_id,
        join_authorization, joined_epoch, vouched_by_issuer, vouches_for_issuer, revoked_at)
     select $1, gen_random_uuid(), decode('04' || lpad(to_hex(n), 128, '0'), 'hex'),
            decode('04' || lpad(to_hex(n + 1000), 128, '0'), 'hex'), $3, $2, '\\x01', 1, $3, $3,
            now()
       from generate_series(1, 98) n`,
    [ann, root.deviceId, new Uint8Array(64)],
  );
  await query(`set role ${passRole}`);
  await expect(addPasskeyDevice(query, ann, join)).resolves.toBe(true);
  await expect(
    addPasskeyDevice(query, ann, {
      ...join,
      deviceId: crypto.randomUUID(),
      signingKey: p256(7),
      wrappingKey: p256(8),
    }),
  ).resolves.toBe(false);
  await query("reset role");
});

it("lists the owner's devices with their statements to a live reader, revoked ones marked", async () => {
  const { query, root, join } = await fixture();
  const other = { ...root, deviceId: crypto.randomUUID() };

  await bootstrapPasskeyVault(query, ann, root);
  await bootstrapPasskeyVault(query, bob, other);
  await addPasskeyDevice(query, ann, join);
  await query("reset role");
  await query(
    "update passkey_device set revoked_at = now() where person_id = $1 and device_id = $2",
    [ann, root.deviceId],
  );
  await query(`set role ${passRole}`);

  const devices = await readPasskeyDevices(query, ann, join.deviceId);

  expect(devices).toEqual(
    [
      { deviceId: root.deviceId, signingKey: root.signingKey, revoked: true, joined: null },
      {
        deviceId: join.deviceId,
        signingKey: join.signingKey,
        revoked: false,
        joined: {
          issuerId: root.deviceId,
          keyEpoch: 1,
          vouchedByIssuer: join.vouchedByIssuer,
          vouchesForIssuer: join.vouchesForIssuer,
        },
      },
    ].toSorted((a, b) => (a.deviceId < b.deviceId ? -1 : 1)),
  );
  await expect(readPasskeyDevices(query, ann, root.deviceId)).resolves.toEqual([]);
  await expect(readPasskeyDevices(query, ann, other.deviceId)).resolves.toEqual([]);
  await expect(readPasskeyDevices(query, bob, other.deviceId)).resolves.toMatchObject([
    { deviceId: other.deviceId, joined: null },
  ]);
  await query("reset role");
});

it("measures the account scope in bytes", async () => {
  const { query, root } = await fixture();

  await expect(
    bootstrapPasskeyVault(query, ann, { ...root, accountScope: "é".repeat(1025) }),
  ).rejects.toThrow(/violates check constraint/);
  await expect(
    bootstrapPasskeyVault(query, bob, { ...root, accountScope: "é".repeat(1024) }),
  ).resolves.toBe(true);
  await query("reset role");
});

it("grants the Pass role updates only on mutable passkey columns", async () => {
  const { query } = await fixture();

  const columns = await query<{ table_name: string; column_name: string }>(
    `select table_name, column_name from information_schema.columns
       where table_schema = 'public' and table_name like 'passkey\\_%'
         and has_column_privilege(format('public.%I', table_name), column_name, 'UPDATE')
       order by table_name, column_name`,
  );

  expect(columns.map(({ table_name, column_name }) => `${table_name}.${column_name}`)).toEqual([
    "passkey_device.revoked_at",
    "passkey_record.envelope",
    "passkey_record.key_epoch",
    "passkey_record.revision",
    "passkey_record.signature",
    "passkey_record.tombstone",
    "passkey_record.writer_id",
    "passkey_vault.key_epoch",
  ]);
  await query("reset role");
});

it("lets the Pass role add and read a rotation once per epoch, never change or remove it", async () => {
  const { query, root, join } = await fixture();

  const rotation = {
    revoked: [join.deviceId],
    devices: new Uint8Array(279).fill(9),
    tag: new Uint8Array(32).fill(10),
    signature: new Uint8Array(64).fill(11),
  };

  const insert = (keyEpoch: number) =>
    query(
      `insert into passkey_rotation
         (person_id, key_epoch, issuer_id, revoked, devices, tag, signature)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        ann,
        keyEpoch,
        root.deviceId,
        rotation.revoked,
        rotation.devices,
        rotation.tag,
        rotation.signature,
      ],
    );

  await bootstrapPasskeyVault(query, ann, root);
  await addPasskeyDevice(query, ann, join);
  await expect(insert(1)).rejects.toThrow(/violates check constraint/);
  await insert(2);
  await expect(insert(2)).rejects.toThrow(/duplicate key/);
  await expect(
    query(
      `select key_epoch::float8 as "keyEpoch", issuer_id as "issuerId", revoked, devices, tag,
              signature
         from passkey_rotation where person_id = $1`,
      [ann],
    ),
  ).resolves.toEqual([{ keyEpoch: 2, issuerId: root.deviceId, ...rotation }]);
  await expect(query("update passkey_rotation set tag = tag")).rejects.toThrow(/permission denied/);
  await expect(query("delete from passkey_rotation")).rejects.toThrow(/permission denied/);
  await query("reset role");
});

async function seedRecords(query: Query, writerId: string, count: number, bytes: number) {
  await query("reset role");
  await query(
    `insert into passkey_record
       (person_id, record_id, revision, key_epoch, writer_id, envelope, tombstone, signature)
     select $1, gen_random_uuid(), 1, 1, $2, decode(repeat('01', $4::int), 'hex'), false,
            decode(repeat('00', 64), 'hex')
       from generate_series(1, $3::int)`,
    [ann, writerId, count, bytes],
  );
  await query(`set role ${passRole}`);
}

it("lists only the owner's records to a live device in record ID order, tombstones included", async () => {
  const { query, root, join, write } = await fixture();
  const other = { ...root, deviceId: crypto.randomUUID() };
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

  await bootstrapPasskeyVault(query, ann, root);
  await bootstrapPasskeyVault(query, bob, other);
  await addPasskeyDevice(query, ann, join);

  for (const recordId of ids) await putPasskeyRecord(query, ann, { ...write, recordId });

  await putPasskeyRecord(query, ann, {
    ...write,
    recordId: ids[1]!,
    baseRevision: 1,
    envelope: null,
    tombstone: true,
  });
  await putPasskeyRecord(query, bob, { ...write, writerId: other.deviceId });

  const { records, next } = await readPasskeyRecords(query, ann, root.deviceId, null);

  expect(records.map(({ recordId }) => recordId)).toEqual(ids.toSorted());
  expect(records.find(({ recordId }) => recordId === ids[1])).toMatchObject({
    revision: 2,
    envelope: null,
    tombstone: true,
  });
  expect(next).toBeNull();
  await expect(readPasskeyRecords(query, ann, other.deviceId, null)).resolves.toEqual({
    records: [],
    next: null,
  });
  await expect(readPasskeyRecords(query, bob, other.deviceId, null)).resolves.toMatchObject({
    records: [{ recordId: write.recordId, writerId: other.deviceId }],
  });
  await query("reset role");
  await query(
    "update passkey_device set revoked_at = now() where person_id = $1 and device_id = $2",
    [ann, join.deviceId],
  );
  await query(`set role ${passRole}`);
  await expect(readPasskeyRecords(query, ann, join.deviceId, null)).resolves.toEqual({
    records: [],
    next: null,
  });
  await query("reset role");
});

it("pages after 256 records and continues after the last record ID", async () => {
  const { query, root } = await fixture();

  await bootstrapPasskeyVault(query, ann, root);
  await seedRecords(query, root.deviceId, 257, 1);

  const first = await readPasskeyRecords(query, ann, root.deviceId, null);
  const second = await readPasskeyRecords(query, ann, root.deviceId, first.next);

  expect(first.records).toHaveLength(256);
  expect(first.next).toBe(first.records.at(-1)!.recordId);
  expect(second.records).toHaveLength(1);
  expect(second.records[0]!.recordId > first.next!).toBe(true);
  expect(second.next).toBeNull();
  await query("reset role");
});
