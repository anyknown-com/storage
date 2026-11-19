import type { Store } from "../../store";
import { knownFrame } from "../known-frame";
import type { AppFrame, AppReceiptResult } from "./types";

export async function writeReceipt(
  store: Store,
  statement: string,
  frame: AppFrame,
  values: unknown[],
): Promise<AppReceiptResult> {
  const [receipt] = await store.query(statement, [
    frame.personId,
    frame.frameId,
    frame.appId,
    ...values,
  ]);

  if (receipt) return "written";

  return (await knownFrame(store.query, frame.personId, frame.frameId)) ? "known" : null;
}
