import type { Store } from "../store";
import { deployColumns, type ServerDeploy } from "./server-deploy";

const update = `update server_deploy set state = 'requested', requested_at = now(), failure = null,
    run_url = null, updated_at = now()
  where state not in ('requested', 'deploying')
  returning ${deployColumns}`;

export async function requestServerDeploy(store: Store): Promise<ServerDeploy | null> {
  const [deploy] = await store.query<ServerDeploy>(update);

  return deploy ?? null;
}
