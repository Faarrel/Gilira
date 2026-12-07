/** A business-rule refusal. The message is shown to the user as is. */
export class Ditolak extends Error {
  constructor(
    message: string,
    readonly status = 409,
    /** Public code of the visitor's own ticket that caused the refusal, if any. */
    readonly kodeTiket?: string,
  ) {
    super(message);
  }
}
