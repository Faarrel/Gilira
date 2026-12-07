/** A business-rule refusal. The message is shown to the user as is. */
export class Ditolak extends Error {
  readonly status: number;
  /** Public code of the visitor's own ticket that caused the refusal, if any. */
  readonly kodeTiket: string | undefined;

  // Plain fields, not parameter properties: Node's type stripping (scripts, workers) rejects those.
  constructor(message: string, status = 409, kodeTiket?: string) {
    super(message);
    this.status = status;
    this.kodeTiket = kodeTiket;
  }
}
