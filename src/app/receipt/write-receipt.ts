import type { Query } from "../../query";
import { knownFrame } from "../known-frame";
import type { AppFrame, AppReceiptResult } from "./types";

export async function writeReceipt(
  query: Query,
  statement: string,
  frame: AppFrame,
  values: unknown[],
): Promise<AppReceiptResult> {
  const [receipt] = await query(statement, [frame.personId, frame.frameId, frame.appId, ...values]);

  if (receipt) return "written";

  return (await knownFrame(query, frame.personId, frame.frameId)) ? "known" : null;
}
