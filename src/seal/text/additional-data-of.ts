export function additionalDataOf(personId: string) {
  return new TextEncoder().encode(`person:${personId}`);
}
