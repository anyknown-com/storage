import { bytesOfBase64url } from "./bytes-of-base64url";
import { tokenPattern } from "./constants";
import { NotATokenError } from "./not-a-token-error";

export function parseToken(token: string) {
  const match = tokenPattern.exec(token);

  if (!match) throw new NotATokenError();

  return { n: Number(match[1]), sealed: bytesOfBase64url(match[2]) };
}
