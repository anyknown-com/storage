export class UnreportedLossError extends Error {
  constructor(personId: string) {
    super(`Person ${personId} has a lost file whose report is not acknowledged`);
    this.name = "UnreportedLossError";
  }
}
