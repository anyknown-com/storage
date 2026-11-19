export type Gate = { open: () => void; passed: Promise<void> };

export function gate(): Gate {
  const made: Gate = { open: () => {}, passed: Promise.resolve() };

  made.passed = new Promise((resolve) => (made.open = resolve));

  return made;
}
