export type Plan = "free" | "plus";

export type PersonPlan = { plan: Plan; planUntil: Date | null };
