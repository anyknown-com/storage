import type { Store } from "../store";
import { releaseColumns, type MacRelease } from "./mac-release";

const update = `update mac_release set state = 'releasing', updated_at = now()
  where state = 'requested'
  returning ${releaseColumns}`;

export async function claimMacRelease(store: Store): Promise<MacRelease | null> {
  const [release] = await store.query<MacRelease>(update);

  return release ?? null;
}
