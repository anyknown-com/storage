import { expect, it } from "vitest";
import { migrate } from "../../src/migrate";
import {
  bootstrapPasskeyVault,
  putPasskeyRecord,
  readPasskeyRecord,
} from "../../src/passkey/vault";
import { startCluster } from "./cluster";

const root = () => ({
  accountScope: "https://test.invalid",
  deviceId: crypto.randomUUID(),
  signingKey: Uint8Array.of(4, ...new Uint8Array(64)),
  wrappingKey: Uint8Array.of(4, ...new Uint8Array(64).fill(1)),
  wrappingProof: new Uint8Array(64),
});

it("permits only one root and one stale-base winner across two Postgres connections", async () => {
  const cluster = startCluster();
  const first = await cluster.connect();
  const second = await cluster.connect();
  const person = crypto.randomUUID();
  const a = root();
  const b = root();

  try {
    await migrate(first.query);
    await first.query("insert into person (id, email) values ($1, 'one@example.invalid')", [
      person,
    ]);

    const [firstWon, secondWon] = await Promise.all([
      bootstrapPasskeyVault(first.query, person, a),
      bootstrapPasskeyVault(second.query, person, b),
    ]);

    expect(Number(firstWon) + Number(secondWon)).toBe(1);

    const write = {
      recordId: crypto.randomUUID(),
      baseRevision: 0,
      keyEpoch: 1,
      writerId: (firstWon ? a : b).deviceId,
      envelope: Uint8Array.of(1),
      tombstone: false,
      signature: new Uint8Array(64),
    };

    await expect(putPasskeyRecord(first.query, person, write)).resolves.toBe(1);

    const edits = await Promise.all([
      putPasskeyRecord(first.query, person, {
        ...write,
        baseRevision: 1,
        envelope: Uint8Array.of(2),
      }),
      putPasskeyRecord(second.query, person, {
        ...write,
        baseRevision: 1,
        envelope: Uint8Array.of(3),
      }),
    ]);

    expect(edits.filter((rev) => rev === 2)).toHaveLength(1);
    expect(edits.filter((rev) => rev === null)).toHaveLength(1);
    await expect(
      readPasskeyRecord(first.query, person, write.writerId, write.recordId),
    ).resolves.toMatchObject({ revision: 2 });
  } finally {
    await Promise.all([first.close(), second.close()]);
    cluster.close();
  }
});
