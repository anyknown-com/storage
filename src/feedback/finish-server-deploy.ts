import type { Store } from "../store";
import { deployColumns, type ServerDeploy, type ServerDeployEnd } from "./server-deploy";

const update = `update server_deploy set state = $1, deployed = coalesce($2, deployed),
    failure = $3, run_url = $4, updated_at = now()
  where state in ('requested', 'deploying')
  returning ${deployColumns}`;

export async function finishServerDeploy(
  store: Store,
  end: ServerDeployEnd,
): Promise<ServerDeploy | null> {
  const params =
    end.state === "deployed"
      ? [end.state, end.deployed, null, end.runUrl]
      : [end.state, null, end.failure, end.runUrl];

  const [deploy] = await store.query<ServerDeploy>(update, params);

  return deploy ?? null;
}
