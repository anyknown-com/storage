import type { Store } from "../store";
import { deployColumns, type ServerDeploy } from "./server-deploy";

const select = `select ${deployColumns} from server_deploy`;

export async function readServerDeploy(store: Store): Promise<ServerDeploy> {
  const [deploy] = await store.query<ServerDeploy>(select);

  return deploy;
}
