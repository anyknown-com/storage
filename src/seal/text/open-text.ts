import { additionalDataOf } from "./additional-data-of";
import { ivLength } from "./constants";
import { keyOf } from "./key-of";
import { parseToken } from "./parse-token";
import type { Json, TextKeys } from "./types";

// Each stage is its own frame, so its copy (sealed bytes, clear bytes) is dropped when the next starts.
const clearOf = (keys: TextKeys, personId: string, token: string) => {
  const { n, sealed } = parseToken(token);

  return crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: sealed.subarray(0, ivLength),
      additionalData: additionalDataOf(personId),
    },
    keyOf(keys, n),
    sealed.subarray(ivLength),
  );
};

const jsonOf = async (keys: TextKeys, personId: string, token: string) =>
  new TextDecoder().decode(await clearOf(keys, personId, token));

export async function openText(keys: TextKeys, personId: string, token: string): Promise<Json> {
  return JSON.parse(await jsonOf(keys, personId, token));
}
