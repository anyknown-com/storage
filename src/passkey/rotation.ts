import type { Query } from "../query";
import { type PasskeyRecord, passkeyRecordsPerPerson } from "./vault";

export type PasskeyRotation = {
  keyEpoch: number;
  issuerId: string;
  issuerSigningKey: Uint8Array;
  revoked: string[];
  devices: Uint8Array;
  tag: Uint8Array;
  signature: Uint8Array;
};

type RotatedRecord = Pick<PasskeyRecord, "recordId" | "envelope" | "tombstone" | "signature"> & {
  baseRevision: number;
};

type Rotation = Omit<PasskeyRotation, "issuerSigningKey"> & {
  baseEpoch: number;
  records: RotatedRecord[];
};

const deviceBytes = 279;
const deviceIdBytes = 36;
const lowerUuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

const ascending = (ids: string[]) =>
  ids.every((id, n) => lowerUuid.test(id) && (n === 0 || ids[n - 1]! < id));

function deviceIdsOf(devices: Uint8Array): string[] {
  const decoder = new TextDecoder();

  return Array.from({ length: devices.length / deviceBytes }, (_, n) =>
    decoder.decode(devices.subarray(n * deviceBytes, n * deviceBytes + deviceIdBytes)),
  );
}

function wellFormed(
  { baseEpoch, keyEpoch, issuerId, revoked, devices, records }: Rotation,
  deviceIds: string[],
): boolean {
  const remaining = new Set(deviceIds);

  return (
    Number.isSafeInteger(keyEpoch) &&
    baseEpoch >= 1 &&
    keyEpoch === baseEpoch + 1 &&
    devices.length > 0 &&
    devices.length % deviceBytes === 0 &&
    ascending(deviceIds) &&
    revoked.length > 0 &&
    ascending(revoked) &&
    revoked.every((id) => !remaining.has(id)) &&
    remaining.has(issuerId) &&
    records.length <= passkeyRecordsPerPerson &&
    new Set(records.map(({ recordId }) => recordId)).size === records.length &&
    records.every(
      ({ baseRevision, envelope, tombstone }) =>
        Number.isSafeInteger(baseRevision) &&
        baseRevision >= 1 &&
        baseRevision < Number.MAX_SAFE_INTEGER &&
        tombstone === (envelope === null),
    )
  );
}

type RotationCheck = {
  current: boolean;
  issuer: boolean;
  devicesKnown: boolean;
  devicesComplete: boolean;
  recordsKnown: boolean;
  recordsCurrent: boolean;
};

const rotationCheck = `with given as (
    select convert_from(substring($4::bytea from n * 279 + 1 for 36), 'UTF8')::uuid as device_id,
           substring($4::bytea from n * 279 + 37 for 65) as signing_key,
           substring($4::bytea from n * 279 + 102 for 65) as wrapping_key
      from generate_series(0, length($4::bytea) / 279 - 1) n
  ),
  live as (
    select device_id, signing_key, wrapping_key from passkey_device
     where person_id = $1 and revoked_at is null
  ),
  listed as (
    select * from unnest($6::uuid[], $7::bigint[], $8::boolean[]) as l(record_id, base, tombstone)
  ),
  stored as (select record_id, revision, tombstone from passkey_record where person_id = $1)
  select v.key_epoch = $2 as current,
         exists (select from live where device_id = $3) as issuer,
         not exists (
           select from given left join live on live.device_id = given.device_id
            where live.device_id is null or live.signing_key <> given.signing_key
               or live.wrapping_key <> given.wrapping_key
         ) and (select count(*) from live where device_id = any($5::uuid[])) = cardinality($5::uuid[])
           as "devicesKnown",
         not exists (
           select from live
            where device_id <> all($5::uuid[]) and device_id not in (select device_id from given)
         ) as "devicesComplete",
         not exists (
           select from listed left join stored on stored.record_id = listed.record_id
            where stored.record_id is null or (stored.tombstone and not listed.tombstone)
         ) as "recordsKnown",
         not exists (
           select from stored left join listed on listed.record_id = stored.record_id
            where listed.record_id is null or listed.base <> stored.revision
         ) as "recordsCurrent"
    from passkey_vault v join person p on p.id = v.person_id
   where v.person_id = $1 and p.deleting_at is null`;

const rotationWrite = `with opened as materialized (select pass_person_open($1)),
  rotation as (
    insert into passkey_rotation (person_id, key_epoch, issuer_id, revoked, devices, tag, signature)
    select $1, $3, $4, $5, $6, $7, $8 from opened returning 1
  ),
  revoked as (
    update passkey_device set revoked_at = now()
     where person_id = $1 and device_id = any($5::uuid[]) and revoked_at is null returning 1
  ),
  records as (
    update passkey_record r set revision = r.revision + 1, key_epoch = $3, writer_id = $4,
           envelope = g.envelope, tombstone = g.tombstone, signature = g.signature
      from unnest($9::uuid[], $10::bigint[], $11::bytea[], $12::boolean[], $13::bytea[])
           as g(record_id, base, envelope, tombstone, signature)
     where r.person_id = $1 and r.record_id = g.record_id and r.revision = g.base
       and (g.tombstone or not r.tombstone)
    returning 1
  ),
  vault as (
    update passkey_vault set key_epoch = $3 where person_id = $1 and key_epoch = $2 returning 1
  )
  select (select count(*) from rotation)::float8 as rotations,
         (select count(*) from revoked)::float8 as revoked,
         (select count(*) from records)::float8 as records,
         (select count(*) from vault)::float8 as vaults`;

// Run rotatePasskeyVault, putPasskeyRecord and addPasskeyDevice only inside one transaction that
// first takes the person's key lock, pg_advisory_xact_lock(hashtextextended('pass-key:' || person, 0)).
// A rotation, a record write and a join then run one after another, and every check here still
// holds when the writes run. The rotation throws on a wrong row count, so the caller rolls back.
export async function rotatePasskeyVault(
  query: Query,
  personId: string,
  rotation: Rotation,
): Promise<{ keyEpoch: number } | "stale" | "invalid"> {
  const { baseEpoch, keyEpoch, issuerId, revoked, devices, tag, signature, records } = rotation;
  const deviceIds = deviceIdsOf(devices);

  if (!wellFormed(rotation, deviceIds)) return "invalid";

  const recordIds = records.map(({ recordId }) => recordId);

  const [check] = await query<RotationCheck>(rotationCheck, [
    personId,
    baseEpoch,
    issuerId,
    devices,
    revoked,
    recordIds,
    records.map(({ baseRevision }) => baseRevision),
    records.map(({ tombstone }) => tombstone),
  ]);

  if (!check) return "invalid";
  if (!check.current) return "stale";
  if (!check.issuer || !check.devicesKnown || !check.recordsKnown) return "invalid";
  if (!check.devicesComplete || !check.recordsCurrent) return "stale";

  const [written] = await query<{
    rotations: number;
    revoked: number;
    records: number;
    vaults: number;
  }>(rotationWrite, [
    personId,
    baseEpoch,
    keyEpoch,
    issuerId,
    revoked,
    devices,
    tag,
    signature,
    recordIds,
    records.map(({ baseRevision }) => baseRevision),
    records.map(({ envelope }) => envelope),
    records.map(({ tombstone }) => tombstone),
    records.map(({ signature: recordSignature }) => recordSignature),
  ]);

  if (
    written?.rotations !== 1 ||
    written.revoked !== revoked.length ||
    written.records !== records.length ||
    written.vaults !== 1
  )
    throw new Error("A passkey rotation wrote the wrong number of rows.");

  return { keyEpoch };
}

export async function readPasskeyRotations(
  query: Query,
  personId: string,
  afterEpoch: number,
): Promise<PasskeyRotation[]> {
  return query<PasskeyRotation>(
    `select r.key_epoch::float8 as "keyEpoch", r.issuer_id as "issuerId",
            d.signing_key as "issuerSigningKey", r.revoked, r.devices, r.tag, r.signature
       from passkey_rotation r
       join person p on p.id = r.person_id
       join passkey_device d on d.person_id = r.person_id and d.device_id = r.issuer_id
      where r.person_id = $1 and r.key_epoch >= $2 and p.deleting_at is null
      order by r.key_epoch`,
    [personId, afterEpoch],
  );
}
