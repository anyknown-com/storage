export type ItemOwner = "ai" | "person";

export type ItemState = "todo" | "doing" | "done" | "dropped";

export type ItemPriority = "high" | "normal" | "low";

// the signal whose run made the work, or outside text an AI run read; null once the person takes the item over
export type ItemOrigin = { signal: string } | { outside: true };

export type Item = {
  personId: string;
  id: string;
  parentId: string | null;
  goal: boolean;
  title: string;
  doneDefinition: string | null;
  owner: ItemOwner;
  state: ItemState;
  priority: ItemPriority;
  startDate: string | null;
  dueDate: string | null;
  expireDate: string | null;
  said: string[];
  rank: string;
  origin: ItemOrigin | null;
  seq: number;
  stateAt: Date;
  createdAt: Date;
};

export type ItemChange = {
  personId: string;
  rowId: string;
  runId?: string | null;
  model?: string | null;
  op: "add" | "set" | "move";
  by: ItemOwner;
  input: number | null;
  fields: string[];
  item: Omit<Item, "personId" | "origin" | "seq" | "stateAt" | "createdAt"> & {
    origin?: ItemOrigin | null;
  };
  proof?: string;
};

export const columns = `person_id as "personId", id, parent_id as "parentId", goal, title,
  done_definition as "doneDefinition", owner, state, priority, start_date as "startDate",
  due_date as "dueDate", expire_date as "expireDate", said, rank, origin, seq::int as seq,
  state_at as "stateAt", created_at as "createdAt"`;
