import type { Store } from "../store";
import { releaseColumns, type MacRelease, type MacReleaseEnd } from "./mac-release";

const update = `update mac_release set state = $1, last_version = coalesce($2, last_version),
    failure = $3, updated_at = now()
  where state = 'releasing' or ($1 = 'released' and state = 'failed')
  returning ${releaseColumns}`;

export async function finishMacRelease(
  store: Store,
  end: MacReleaseEnd,
): Promise<MacRelease | null> {
  const params =
    end.state === "released" ? [end.state, end.version, null] : [end.state, null, end.failure];

  const [release] = await store.query<MacRelease>(update, params);

  return release ?? null;
}
