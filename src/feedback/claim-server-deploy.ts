import type { Store } from "../store";
import { deployColumns, type ServerDeploy } from "./server-deploy";

const update = `update server_deploy set state = 'deploying', updated_at = now()
  where state = 'requested'
  returning ${deployColumns}`;

export async function claimServerDeploy(store: Store): Promise<ServerDeploy | null> {
  const [deploy] = await store.query<ServerDeploy>(update);

  return deploy ?? null;
}
