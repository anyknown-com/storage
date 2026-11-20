import { bytesOfBase64url } from "./bytes-of-base64url";
import { NotATokenError } from "./not-a-token-error";
import { tokenPartsOf } from "./token-parts-of";

export function parseToken(token: string) {
  const parts = tokenPartsOf(token);

  if (!parts) throw new NotATokenError();

  return { n: parts.n, sealed: bytesOfBase64url(token, parts.from) };
}
