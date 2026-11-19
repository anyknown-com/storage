export const personClosed = (error: unknown) =>
  error instanceof Error && error.message.includes("pass_person_closed");
