export const objectNamespaces = {
  person: ["<personId>/", "actions/<personId>/", "workspaces/<personId>/"],
  app: ["apps/<appId>/"],
  // Their record is in a Durable Object's storage, not in a row, so the sweep keeps them.
  held: ["claude/<personId>/"],
  control: ["deleted/"],
} as const;
