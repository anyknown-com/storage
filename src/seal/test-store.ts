import type { Query } from "../query";
import type { Store } from "../store";
import { openText, sealText } from "./text";
import { randomTextKey, textKeysOf } from "./text/fixture";

export async function testStore(query: Query): Promise<Store> {
  const keys = textKeysOf(1, { 1: await randomTextKey() });

  return {
    query,
    vault: {
      seal: (personId, value) => sealText(keys, personId, value),
      open: (personId, token) => openText(keys, personId, token),
    },
  };
}
