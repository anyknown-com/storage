import { additionalDataOf } from "./additional-data-of";
import { ivLength } from "./constants";
import { keyOf } from "./key-of";
import { parseToken } from "./parse-token";
import type { Json, TextKeys } from "./types";

export async function openText(keys: TextKeys, personId: string, token: string): Promise<Json> {
  const { n, sealed } = parseToken(token);

  const clear = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: sealed.subarray(0, ivLength),
      additionalData: additionalDataOf(personId),
    },
    keyOf(keys, n),
    sealed.subarray(ivLength),
  );

  return JSON.parse(new TextDecoder().decode(clear));
}
