import type { Store } from "../../store";
import { sealFields } from "../sealed";
import type { SignalChange } from "../signal";
import { addStatement } from "./add-statement";
import { resumeStatement } from "./resume-statement";
import { setStatement } from "./set-statement";
import { deleteStatement, endStatement, pauseStatement, rotateStatement } from "./state-statement";

const content = ["title", "summary", "instruction", "spec", "scope", "model"];

const json = (value: unknown) =>
  value === null || value === undefined ? null : JSON.stringify(value);

async function addParams(store: Store, change: Extract<SignalChange, { op: "add" }>) {
  const { personId, signal, nextAt, cursor, hook } = change;
  const sealed = await sealFields(store, personId, signal);

  return [
    signal.id,
    json(content),
    signal.kind,
    sealed.title,
    sealed.summary,
    sealed.instruction,
    json(sealed.spec),
    signal.scope,
    json(signal.model),
    nextAt,
    json(cursor),
    hook?.hash ?? null,
    hook?.secret ?? null,
    hook?.iv ?? null,
    hook?.keyId ?? null,
    signal.executionMode ?? null,
    signal.permissionMode ?? null,
  ];
}

async function setParams(store: Store, change: Extract<SignalChange, { op: "set" }>) {
  const { personId, signalId, revision, fields, nextAt } = change;
  const sealed = await sealFields(store, personId, fields);

  return [
    signalId,
    json(Object.keys(fields)),
    revision,
    sealed.title,
    sealed.summary,
    sealed.instruction,
    json(sealed.spec),
    fields.scope ?? null,
    json(fields.model),
    nextAt,
    fields.executionMode ?? null,
    fields.permissionMode ?? null,
  ];
}

export async function signalStatement(
  store: Store,
  change: SignalChange,
): Promise<{ statement: string; params: unknown[] }> {
  switch (change.op) {
    case "add":
      return { statement: addStatement, params: await addParams(store, change) };
    case "set":
      return { statement: setStatement, params: await setParams(store, change) };
    case "resume":
      return {
        statement: resumeStatement,
        params: [
          change.signalId,
          json(["state"]),
          change.revision,
          change.nextAt,
          json(change.cursor),
          change.lateId,
          await store.vault.seal(change.personId, ""),
        ],
      };
    case "rotate":
      return {
        statement: rotateStatement,
        params: [
          change.signalId,
          json(["hook"]),
          change.revision,
          change.hook.hash,
          change.hook.secret,
          change.hook.iv,
          change.hook.keyId,
        ],
      };
    default:
      return {
        statement: { pause: pauseStatement, delete: deleteStatement, end: endStatement }[change.op],
        params: [change.signalId, json(["state"]), change.revision],
      };
  }
}
