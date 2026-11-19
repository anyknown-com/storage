import type { Query } from "../../query";
import { readRow } from "../../thread/read-row";
import type { ThreadRow } from "../../thread/row";
import { knownFrame } from "../known-frame";
import type { AppInput, AppInputWrite } from "./types";
import { writeComment } from "./write-comment";

export async function writeInput(
  query: Query,
  statement: string,
  input: AppInput,
  values: unknown[],
): Promise<AppInputWrite | null> {
  const row = await writeComment<ThreadRow>(query, statement, [
    input.personId,
    input.frameId,
    input.appId,
    input.text,
    JSON.stringify(input.body ?? {}),
    ...values,
  ]);

  if (row) return { row, known: false };
  if (!(await knownFrame(query, input.personId, input.frameId))) return null;

  const stored = await readRow(query, input.personId, input.frameId);

  return stored?.kind === "input" ? { row: stored, known: true } : null;
}
