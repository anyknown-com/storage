import type { Store } from "../store";
import type { MainCommit } from "./mac-release";
import { deployColumns, type ServerDeploy } from "./server-deploy";

const update = `update server_deploy set commits = $1 returning ${deployColumns}`;

export async function saveServerCommits(
  store: Store,
  commits: MainCommit[],
): Promise<ServerDeploy> {
  const [deploy] = await store.query<ServerDeploy>(update, [JSON.stringify(commits)]);

  return deploy;
}
