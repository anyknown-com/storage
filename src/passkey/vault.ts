import type { Query } from "../query";

export type PasskeyVault = { accountScope: string; rootDeviceId: string; keyEpoch: number };

export type PasskeyDevice = {
  deviceId: string;
  signingKey: Uint8Array;
  wrappingKey: Uint8Array;
  wrappingProof: Uint8Array;
  issuerId: string | null;
  joinAuthorization: Uint8Array | null;
  revokedAt: Date | null;
};

export type PasskeyRecord = {
  recordId: string;
  revision: number;
  keyEpoch: number;
  writerId: string;
  envelope: Uint8Array | null;
  tombstone: boolean;
  signature: Uint8Array;
};

type Bootstrap = Pick<PasskeyVault, "accountScope"> &
  Pick<PasskeyDevice, "deviceId" | "signingKey" | "wrappingKey" | "wrappingProof">;

export async function bootstrapPasskeyVault(
  query: Query,
  personId: string,
  { accountScope, deviceId, signingKey, wrappingKey, wrappingProof }: Bootstrap,
): Promise<boolean> {
  const made = await query(
    `with opened as materialized (select pass_person_open($1)),
       vault as (
         insert into passkey_vault (person_id, account_scope, root_device_id, key_epoch)
         select $1, $2, $3, 1 from opened
         on conflict (person_id) do nothing returning person_id
       )
       insert into passkey_device (person_id, device_id, signing_key, wrapping_key, wrapping_proof)
       select person_id, $3, $4, $5, $6 from vault returning device_id`,
    [personId, accountScope, deviceId, signingKey, wrappingKey, wrappingProof],
  );

  return made.length > 0;
}

export async function readPasskeyVault(
  query: Query,
  personId: string,
): Promise<PasskeyVault | null> {
  const [vault] = await query<PasskeyVault>(
    `select account_scope as "accountScope", root_device_id as "rootDeviceId",
            key_epoch::float8 as "keyEpoch"
       from passkey_vault join person on person.id = passkey_vault.person_id
      where person_id = $1 and person.deleting_at is null`,
    [personId],
  );

  return vault ?? null;
}

export async function readPasskeyDevice(
  query: Query,
  personId: string,
  deviceId: string,
): Promise<PasskeyDevice | null> {
  const [device] = await query<PasskeyDevice>(
    `select device_id as "deviceId", signing_key as "signingKey", wrapping_key as "wrappingKey",
            wrapping_proof as "wrappingProof", issuer_id as "issuerId", join_authorization as "joinAuthorization", revoked_at as "revokedAt"
       from passkey_device join person on person.id = passkey_device.person_id
      where person_id = $1 and device_id = $2 and person.deleting_at is null`,
    [personId, deviceId],
  );

  return device ?? null;
}

export const passkeyRecordsPerPerson = 500;

export async function putPasskeyRecord(
  query: Query,
  personId: string,
  {
    recordId,
    baseRevision,
    keyEpoch,
    writerId,
    envelope,
    tombstone,
    signature,
  }: Omit<PasskeyRecord, "revision"> & { baseRevision: number },
): Promise<number | "full" | null> {
  if (
    !Number.isSafeInteger(baseRevision) ||
    baseRevision < 0 ||
    baseRevision >= Number.MAX_SAFE_INTEGER
  )
    return null;

  const [row] = await query<{ revision: number | null; capped: boolean }>(
    `with opened as materialized (select pass_person_open($1)),
       allowed as materialized (
         select v.person_id from opened, passkey_vault v
           join passkey_device d on d.person_id = v.person_id and d.device_id = $5
         where v.person_id = $1 and v.key_epoch = $4 and d.revoked_at is null
       ),
       counted as materialized (
         select count(*) >= $9 and count(*) filter (where record_id = $2) = 0 as capped
           from passkey_record where person_id = $1 and $3::bigint = 0
       ),
       made as (
         insert into passkey_record
           (person_id, record_id, revision, key_epoch, writer_id, envelope, tombstone, signature)
         select person_id, $2, 1, $4, $5, $6, $7, $8 from allowed, counted
          where $3::bigint = 0 and not counted.capped
         on conflict (person_id, record_id) do nothing returning revision
       ),
       changed as (
         update passkey_record r set revision = r.revision + 1, key_epoch = $4,
           writer_id = $5, envelope = $6, tombstone = $7, signature = $8
         from allowed where r.person_id = allowed.person_id and r.record_id = $2
           and r.revision = $3::bigint and $3::bigint > 0 and not r.tombstone
         returning r.revision
       )
       select revision::float8, false as capped from made
       union all select revision::float8, false from changed
       union all select null, true from allowed, counted where counted.capped`,
    [
      personId,
      recordId,
      baseRevision,
      keyEpoch,
      writerId,
      envelope,
      tombstone,
      signature,
      passkeyRecordsPerPerson,
    ],
  );

  if (row?.capped) return "full";

  return row?.revision ?? null;
}

export async function readPasskeyRecord(
  query: Query,
  personId: string,
  readerId: string,
  recordId: string,
): Promise<PasskeyRecord | null> {
  const [row] = await query<PasskeyRecord>(
    `select r.record_id as "recordId", r.revision::float8 as revision,
            r.key_epoch::float8 as "keyEpoch", r.writer_id as "writerId",
            r.envelope, r.tombstone, r.signature
       from passkey_record r
       join person p on p.id = r.person_id
       join passkey_device d on d.person_id = r.person_id and d.device_id = $2
      where r.person_id = $1 and r.record_id = $3 and p.deleting_at is null
        and d.revoked_at is null`,
    [personId, readerId, recordId],
  );

  return row ?? null;
}

const pageRecords = 256;

export async function readPasskeyRecords(
  query: Query,
  personId: string,
  readerId: string,
  after: string | null,
): Promise<{ records: PasskeyRecord[]; next: string | null }> {
  const rows = await query<PasskeyRecord & { more: boolean }>(
    `select r.record_id as "recordId", r.revision::float8 as revision,
            r.key_epoch::float8 as "keyEpoch", r.writer_id as "writerId",
            r.envelope, r.tombstone, r.signature,
            lead(r.record_id) over (order by r.record_id) is not null as more
       from passkey_record r
       join person p on p.id = r.person_id
       join passkey_device d on d.person_id = r.person_id and d.device_id = $2
      where r.person_id = $1 and ($3::uuid is null or r.record_id > $3::uuid)
        and p.deleting_at is null and d.revoked_at is null
      order by r.record_id
      limit $4`,
    [personId, readerId, after, pageRecords],
  );

  const last = rows.at(-1);

  return {
    records: rows.map(({ more: _more, ...record }) => record),
    next: last?.more ? last.recordId : null,
  };
}

type Join = Pick<PasskeyVault, "accountScope" | "keyEpoch"> &
  Pick<PasskeyDevice, "deviceId" | "signingKey" | "wrappingKey" | "wrappingProof"> & {
    issuerId: string;
    joinAuthorization: Uint8Array;
    vouchedByIssuer: Uint8Array;
    vouchesForIssuer: Uint8Array;
    name?: string | null;
  };

const devicesPerPerson = 100;

export async function addPasskeyDevice(
  query: Query,
  personId: string,
  {
    accountScope,
    keyEpoch,
    issuerId,
    deviceId,
    signingKey,
    wrappingKey,
    wrappingProof,
    joinAuthorization,
    vouchedByIssuer,
    vouchesForIssuer,
    name = null,
  }: Join,
): Promise<boolean> {
  const made = await query(
    `with opened as materialized (select pass_person_open($1))
      insert into passkey_device
        (person_id, device_id, signing_key, wrapping_key, wrapping_proof, issuer_id,
         join_authorization, joined_epoch, vouched_by_issuer, vouches_for_issuer, name)
      select v.person_id, $5, $6, $7, $8, $4, $9, $3, $10, $11, $13 from opened, passkey_vault v
        join passkey_device issuer on issuer.person_id = v.person_id and issuer.device_id = $4
      where v.person_id = $1 and v.account_scope = $2 and v.key_epoch = $3 and issuer.revoked_at is null
        and (select count(*) from passkey_device d where d.person_id = $1) < $12
      on conflict do nothing returning device_id`,
    [
      personId,
      accountScope,
      keyEpoch,
      issuerId,
      deviceId,
      signingKey,
      wrappingKey,
      wrappingProof,
      joinAuthorization,
      vouchedByIssuer,
      vouchesForIssuer,
      devicesPerPerson,
      name,
    ],
  );

  return made.length > 0;
}

export type PasskeyAccountDevice = {
  deviceId: string;
  signingKey: Uint8Array;
  wrappingKey: Uint8Array;
  wrappingProof: Uint8Array;
  revoked: boolean;
  name: string | null;
  joined: {
    issuerId: string;
    keyEpoch: number;
    vouchedByIssuer: Uint8Array;
    vouchesForIssuer: Uint8Array;
  } | null;
};

type DeviceRow = Omit<PasskeyAccountDevice, "joined"> & {
  issuerId: string | null;
  keyEpoch: number | null;
  vouchedByIssuer: Uint8Array | null;
  vouchesForIssuer: Uint8Array | null;
};

export async function readPasskeyDevices(
  query: Query,
  personId: string,
  readerId: string,
): Promise<PasskeyAccountDevice[]> {
  const rows = await query<DeviceRow>(
    `select d.device_id as "deviceId", d.signing_key as "signingKey",
            d.wrapping_key as "wrappingKey", d.wrapping_proof as "wrappingProof",
            d.revoked_at is not null as revoked, d.issuer_id as "issuerId",
            d.joined_epoch::float8 as "keyEpoch", d.vouched_by_issuer as "vouchedByIssuer",
            d.vouches_for_issuer as "vouchesForIssuer", d.name
       from passkey_device d
       join person p on p.id = d.person_id
       join passkey_device reader on reader.person_id = d.person_id and reader.device_id = $2
      where d.person_id = $1 and p.deleting_at is null and reader.revoked_at is null
      order by d.device_id`,
    [personId, readerId],
  );

  return rows.map(
    ({
      deviceId,
      signingKey,
      wrappingKey,
      wrappingProof,
      revoked,
      name,
      issuerId,
      keyEpoch,
      vouchedByIssuer,
      vouchesForIssuer,
    }) => ({
      deviceId,
      signingKey,
      wrappingKey,
      wrappingProof,
      revoked,
      name,
      joined:
        issuerId && keyEpoch && vouchedByIssuer && vouchesForIssuer
          ? { issuerId, keyEpoch, vouchedByIssuer, vouchesForIssuer }
          : null,
    }),
  );
}
