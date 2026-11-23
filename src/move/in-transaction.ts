import type { Query } from "../query";

export async function inTransaction<Result>(query: Query, run: () => Promise<Result>) {
  await query("begin");

  try {
    const result = await run();

    await query("commit");

    return result;
  } catch (error) {
    await query("rollback");

    throw error;
  }
}
