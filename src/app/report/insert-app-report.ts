import type { Query } from "../../query";
import type { AppReport } from "./types";

const statement = `insert into app_report (id, slug, reason, email, ip_hash)
  values ($1, $2, $3, lower($4), $5)`;

export async function insertAppReport(query: Query, report: AppReport): Promise<void> {
  const { id, slug, reason, email, ipHash } = report;

  await query(statement, [id, slug, reason, email, ipHash]);
}
