import type { Store } from "../store";
import { releaseColumns, type MacRelease } from "./mac-release";

const update = `update mac_release set state = 'requested', requested_at = now(), failure = null,
    updated_at = now()
  where state not in ('requested', 'releasing')
  returning ${releaseColumns}`;

export async function requestMacRelease(store: Store): Promise<MacRelease | null> {
  const [release] = await store.query<MacRelease>(update);

  return release ?? null;
}
