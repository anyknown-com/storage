import type { Query } from "../../query";

const lockPerson = "select 1 from person where id = $1 for update";

export async function withPersonLock<Result>(
  query: Query,
  personId: string,
  run: () => Promise<Result>,
): Promise<Result> {
  await query("begin");

  try {
    await query(lockPerson, [personId]);

    const result = await run();

    await query("commit");

    return result;
  } catch (error) {
    await query("rollback");

    throw error;
  }
}
