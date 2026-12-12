import type { Store } from "../store";
import type { DeployingFeedback } from "./feedback";

const select = `select id, commit, updated_at as "claimedAt" from feedback
  where state = 'deploying'`;

export async function readDeployingFeedback(store: Store): Promise<DeployingFeedback[]> {
  return store.query<DeployingFeedback>(select);
}
