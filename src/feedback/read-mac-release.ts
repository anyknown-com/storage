import type { Store } from "../store";
import { releaseColumns, type MacRelease } from "./mac-release";

const select = `select ${releaseColumns} from mac_release`;

export async function readMacRelease(store: Store): Promise<MacRelease> {
  const [release] = await store.query<MacRelease>(select);

  return release;
}
