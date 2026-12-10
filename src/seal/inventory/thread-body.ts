import type { StructuralPaths } from "../types";

const fileRefs = {
  "files.*.id": "appendRow and appendFeedback write file.id",
  "files.*.mediaType": "appendRow and appendFeedback write file.media_type",
  "files.*.size": "appendRow and appendFeedback write file.size",
  "files.*.width": "appendRow and appendFeedback write file.width",
  "files.*.height": "appendRow and appendFeedback write file.height",
};

const opened = { "read.opened": "index thread_memory_opened, readMemory, memorySelect" };

const outlineItem = Object.fromEntries(
  [
    "id",
    "parentId",
    "goal",
    "owner",
    "state",
    "priority",
    "startDate",
    "dueDate",
    "expireDate",
    "said",
    "rank",
    "stateAt",
    "createdAt",
  ].map((field) => [`item.${field}`, "changeStatement writes the item column"]),
);

export const threadBody = {
  input: {
    question:
      "readQuestions, appendAnswer, readOpenQuestions, purge memoryRows, object-keys isOpen, loop sweepAppsOf",
    ...fileRefs,
    "app.appId": "purge appRows; adoptComment and appendFeedback write app.id",
    "app.version": "adoptComment and appendFeedback write the version",
    "app.comment": "adoptComment writes the comment id",
  },
  response: { upTo: "readQuestions, readMemory", ...opened },
  result: { stuck: "readQuestions", ...opened },
  answer: {
    to: "readQuestions",
    target: "readQuestions, appendAnswer, readOpenQuestions, object-keys isOpen, loop sweepAppsOf",
    by: "appendAnswer",
    input: "readQuestions, readItemRows",
  },
  assign: { input: "readItemRows" },
  outline: {
    op: "changeStatement",
    by: "changeStatement",
    input: "readItemRows",
    fields: "changeStatement writes the field names",
    ...outlineItem,
  },
  action: {
    actionId:
      "index thread_action, readOpenActions, readNewestAction, object-keys action-output and push-manifest, loop sweepWorkspacesOf",
    state: "readOpenActions, object-keys push-manifest",
    outputKey: "object-keys action-output, appendOutputRow, commitWorkspaceAction",
    "args.manifestKey": "object-keys push-manifest",
  },
  question: {
    reAsks: "purge memoryRows",
    "proposal.memory.memoryId": "purge memoryRows",
    signal: "purge signalRows",
    "action.id": "loop sweepWorkspacesOf",
    "action.tool": "object-keys app-proposal-blob, loop sweepAppsOf",
    "action.args.app": "object-keys app-proposal-blob, loop sweepAppsOf",
    "action.args.manifest.files.*.key": "object-keys app-proposal-blob",
    "action.args.manifestKey": "object-keys push-manifest",
  },
  memory: {
    action: "memoryBody writes the action",
    memoryId: "memory withReplay, answerStatement, purge memoryRows",
    read: "memoryBody writes memory.read",
    source: "memoryBody writes memory.source",
    by: "memoryBody writes the actor",
    agreed: "memoryBody writes it",
    "scope.id": "memoryBody writes item.id",
    "replaces.id": "replaceStatement and answerStatement write memory.id",
    "attachment.kind": "attach, detach and link-changed statements write the kind",
    fields: "setStatement and answerStatement write the field names",
  },
  signal: {
    op: "signalBody writes the op",
    signalId: "signal withReplay, purge signalRows",
    fields: "signalBody writes the field names",
    by: "signalBody writes the actor",
    "after.spec.kind": "signalBody copies signal.spec",
    "after.scope": "signalBody copies signal.scope",
    "after.model": "signalBody copies signal.model",
    "after.state": "signalBody copies signal.state",
    "after.executionMode": "signalBody copies signal.execution_mode",
    "after.permissionMode": "signalBody copies signal.permission_mode",
  },
  fire: {
    signalId: "readOpenFires, countHookFires, resumeStatement, updateStatement, purge signalRows",
    cause: "readOpenFires, countHookFires, resumeStatement, updateStatement",
  },
  delivery: {
    subscriptionId: "deliver writes thread_subscription.id",
    deliveryId: "deliver writes the deterministic delivery id",
    "seqs.*": "deliver writes the delivered thread seqs; messagesOf reads them",
    more: "deliver writes whether the limit cut the batch",
  },
  report: {
    signalId: "index thread_report_signal, readSignals, readSignalReports, purge signalRows",
    fires: "resumeStatement writes the late count",
    outcome: "readSignals; resumeStatement writes 'late'",
    fireIds: "resumeStatement, readOpenFires, reportSignal",
    signalRunId: "signal_runs.report_seq points back to the row",
    subThreadId: "the sub-thread a sub_thread signal run ran in",
  },
  remind: { question: "purge signalRows and memoryRows" },
  notice: { signals: "purge signalRows" },
  comment: {
    appId: "purge appRows; insertComment writes app.id",
    commentId: "insertComment writes app_comment.id",
    number: "insertComment writes app_comment.number",
    author: "insertComment writes person.email",
    version: "insertComment writes app_comment.version",
  },
  takedown: { appId: "purge appRows" },
  app: {
    appId: "appBody writes app.id",
    slug: "appBody writes app.slug",
    version: "createApp, publishVersion, shareVersion, restoreVersion write it",
    restoredFrom: "restoreVersion writes it",
    shared: "shareVersion writes it",
    by: "createApp, publishVersion, shareVersion, restoreVersion write it",
  },
  "sub-thread-summary": {
    subThreadId: "the sub-thread whose summary the row holds",
    closed: "whether the sub-thread was archived with the summary",
  },
  "sub-agent-result": {
    subAgentRunId: "sub_agent_run.result_seq points back to the row",
    status: "the sub_agent_run.status the run ended with",
  },
} as const satisfies Record<string, StructuralPaths>;

const chunked = { text: "readSearchTexts reads it one chunk at a time" };

// a null thinking is not a string, so it stays in ~
const thought = { ...chunked, thinking: "readTextChunk reads it one chunk at a time" };

export const threadBodyApart = {
  input: chunked,
  response: thought,
  result: thought,
  "sub-thread-summary": chunked,
  "sub-agent-result": chunked,
} as const satisfies Record<string, StructuralPaths>;
