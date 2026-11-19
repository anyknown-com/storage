import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { readRow } from "../../thread/read-row";
import type { ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { knownFrame } from "../known-frame";
import type { AppInput, AppInputWrite } from "./types";
import { writeComment } from "./write-comment";

export async function writeInput(
  store: Store,
  statement: string,
  input: AppInput,
  values: unknown[],
): Promise<AppInputWrite | null> {
  const row = await writeComment<ThreadRow>(store.query, statement, [
    input.personId,
    input.frameId,
    input.appId,
    await store.vault.seal(input.personId, input.text),
    JSON.stringify(await sealBody(store, input.personId, "input", input.body ?? {})),
    ...values,
  ]);

  if (row) return { row: await openRow(store, input.personId, row), known: false };
  if (!(await knownFrame(store.query, input.personId, input.frameId))) return null;

  const stored = await readRow(store, input.personId, input.frameId);

  return stored?.kind === "input" ? { row: stored, known: true } : null;
}
