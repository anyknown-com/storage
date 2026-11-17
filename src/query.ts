export type Query = <UncheckedRow = Record<string, unknown>>(
  statement: string,
  params?: unknown[],
) => Promise<UncheckedRow[]>;
