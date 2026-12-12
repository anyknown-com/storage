import type { Store } from "../store";
import { releaseColumns, type MainCommit, type MacRelease } from "./mac-release";

const update = `update mac_release set last_version = $1, commits = $2, polled_at = now()
  returning ${releaseColumns}`;

export async function saveMacCommits(
  store: Store,
  lastVersion: string | null,
  commits: MainCommit[],
): Promise<MacRelease> {
  const [release] = await store.query<MacRelease>(update, [lastVersion, JSON.stringify(commits)]);

  return release;
}
