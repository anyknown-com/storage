import type { SignalChange } from "../signal";
import { addStatement } from "./add-statement";
import { resumeStatement } from "./resume-statement";
import { setStatement } from "./set-statement";
import { deleteStatement, endStatement, pauseStatement, rotateStatement } from "./state-statement";

const content = ["title", "summary", "instruction", "spec", "scope", "model"];

const json = (value: unknown) =>
  value === null || value === undefined ? null : JSON.stringify(value);

function addParams({ signal, nextAt, cursor, hook }: Extract<SignalChange, { op: "add" }>) {
  return [
    signal.id,
    json(content),
    signal.kind,
    signal.title,
    signal.summary,
    signal.instruction,
    json(signal.spec),
    signal.scope,
    json(signal.model),
    nextAt,
    json(cursor),
    hook?.hash ?? null,
    hook?.secret ?? null,
    hook?.iv ?? null,
    hook?.keyId ?? null,
  ];
}

function setParams({ signalId, revision, fields, nextAt }: Extract<SignalChange, { op: "set" }>) {
  return [
    signalId,
    json(Object.keys(fields)),
    revision,
    fields.title ?? null,
    fields.summary ?? null,
    fields.instruction ?? null,
    json(fields.spec),
    fields.scope ?? null,
    json(fields.model),
    nextAt,
  ];
}

export function signalStatement(change: SignalChange): { statement: string; params: unknown[] } {
  switch (change.op) {
    case "add":
      return { statement: addStatement, params: addParams(change) };
    case "set":
      return { statement: setStatement, params: setParams(change) };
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
