export const nameTaken = (error: unknown) =>
  error instanceof Error && error.message.includes("pass_item_name_unique");
