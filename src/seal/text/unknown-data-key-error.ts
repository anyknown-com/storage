export class UnknownDataKeyError extends Error {
  readonly n: number;

  constructor(n: number) {
    super(`data key ${n} is not among the keys of this person`);
    this.name = "UnknownDataKeyError";
    this.n = n;
  }
}
