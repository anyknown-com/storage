import { onTestFinished } from "vitest";
import type { Query } from "../query";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";

export async function checkedStore(query: Query): Promise<Store> {
  onTestFinished(() => expectSealed(query, "thread"));

  return testStore(query);
}
