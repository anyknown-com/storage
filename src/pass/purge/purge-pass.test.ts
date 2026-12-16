import { describe, expect, it } from "vitest";
import { bootstrapPasskeyVault, putPasskeyRecord } from "../../passkey/vault";
import type { Query } from "../../query";
import { ann, bob, goal, item, passDatabase } from "../grant/fixture";
import { grantKey } from "../grant/grant-key";
import { insertPassGrant } from "../grant/insert-pass-grant";
import { insertDeviceKey } from "../key/insert-device-key";
import { setRecoveryHash } from "../key/set-recovery-hash";
import { proposePassUse } from "../use/propose-pass-use";
import { purgePass } from "./purge-pass";

const tables = [
  "pass_item",
  "pass_value",
  "pass_use",
  "pass_grant",
  "pass_device_key",
  "pass_recovery",
  "passkey_vault",
  "passkey_device",
  "passkey_record",
  "passkey_rotation",
];

async function filled(): Promise<Query> {
  const store = await passDatabase();
  const { query } = store;

  for (const person of [ann, bob]) {
    await query(
      `insert into pass_value (person_id, item_id, field, key_id, iv, sealed)
      values ($1, $2, 'password', 'k1', '\\x00', '\\x03')`,
      [person, item],
    );

    await proposePassUse(store, {
      personId: person,
      goalId: goal,
      actionId: crypto.randomUUID(),
      itemId: item,
      revision: 1,
      field: "password",
      kind: "auth",
      arguments: {},
    });

    await insertPassGrant(store, grantKey({ personId: person }));

    await insertDeviceKey(query, {
      personId: person,
      keyId: "k1",
      publicKey: new Uint8Array(65).fill(4, 0, 1),
      name: "Mac",
    });

    await setRecoveryHash(query, person, new Uint8Array(32));

    const deviceId = crypto.randomUUID();

    await bootstrapPasskeyVault(query, person, {
      accountScope: "https://test.invalid",
      deviceId,
      signingKey: Uint8Array.of(4, ...new Uint8Array(64)),
      wrappingKey: Uint8Array.of(4, ...new Uint8Array(64).fill(1)),
      wrappingProof: new Uint8Array(64),
    });

    await putPasskeyRecord(query, person, {
      recordId: crypto.randomUUID(),
      baseRevision: 0,
      keyEpoch: 1,
      writerId: deviceId,
      envelope: Uint8Array.of(1),
      tombstone: false,
      signature: new Uint8Array(64),
    });

    await query(
      `insert into passkey_rotation
         (person_id, key_epoch, issuer_id, revoked, devices, tag, signature)
       values ($1, 2, $2, array[gen_random_uuid()], $3, $4, $5)`,
      [person, deviceId, new Uint8Array(279), new Uint8Array(32), new Uint8Array(64)],
    );
  }

  return query;
}

async function owners(query: Query): Promise<Record<string, unknown[]>> {
  const entries = await Promise.all(
    tables.map(async (table) => [
      table,
      (await query<{ person_id: string }>(`select person_id from ${table} order by person_id`)).map(
        (row) => row.person_id,
      ),
    ]),
  );

  return Object.fromEntries(entries);
}

describe("purgePass", () => {
  it("does nothing while the person is not being deleted", async () => {
    const query = await filled();

    expect(await purgePass(query, ann)).toBe("not-deleting");
    expect(await owners(query)).toEqual(Object.fromEntries(tables.map((t) => [t, [ann, bob]])));
  });

  it("deletes the Pass rows of a person being deleted, keeps the others, and can run again", async () => {
    const query = await filled();

    await query("update person set deleting_at = now() where id = $1", [ann]);

    expect(await purgePass(query, ann)).toBe("purged");
    expect(await purgePass(query, ann)).toBe("purged");
    expect(await owners(query)).toEqual(Object.fromEntries(tables.map((t) => [t, [bob]])));
  });

  it("needs only select on person and delete on the Pass tables", async () => {
    const query = await filled();

    await query("update person set deleting_at = now() where id = $1", [ann]);
    await query("create role passer");
    await query("grant select on person to passer");
    await query(`grant select, delete on ${tables.join(", ")} to passer`);
    await query("set role passer");
    expect(await purgePass(query, ann)).toBe("purged");
    await query("reset role");

    expect(await owners(query)).toEqual(Object.fromEntries(tables.map((t) => [t, [bob]])));
  });
});
