import type { Store } from "../../store";
import { rewriteFires } from "./rewrite-fires";

export type FireLabel = { id: string; topics: string[] };

export async function labelFires(store: Store, personId: string, labels: FireLabel[]) {
  const topicsById = new Map(labels.map(({ id, topics }) => [id, topics]));

  await rewriteFires(store, personId, [...topicsById.keys()], (id, body) =>
    body.topics === undefined ? { ...body, topics: topicsById.get(id) } : null,
  );
}
