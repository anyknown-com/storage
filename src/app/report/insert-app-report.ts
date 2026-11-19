import type { Store } from "../../store";
import type { AppReport } from "./types";

const statement = `insert into app_report (id, slug, app_id, reason, email, ip_hash)
  values ($1, $2, $3, $4, lower($5), $6)`;

export async function insertAppReport(store: Store, report: AppReport): Promise<void> {
  const { id, slug, appId, reason, email, ipHash } = report;

  await store.query(statement, [id, slug, appId, reason, email, ipHash]);
}
