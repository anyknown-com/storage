import type { Store } from "../../store";
import { rewriteFires } from "./rewrite-fires";

// a fire that missed its labels limit times gets no topics, so no subscription cursor waits on it
export async function missTopics(store: Store, personId: string, ids: string[], limit: number) {
  await rewriteFires(store, personId, ids, (_, body) => {
    if (body.topics !== undefined) return null;

    const misses = (typeof body.topicMisses === "number" ? body.topicMisses : 0) + 1;

    return misses >= limit
      ? { ...body, topics: [], topicMisses: misses }
      : { ...body, topicMisses: misses };
  });
}
