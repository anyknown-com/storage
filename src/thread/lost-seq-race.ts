export const lostSeqRace = (error: unknown) =>
  error instanceof Error && error.message.includes("thread_pkey");
