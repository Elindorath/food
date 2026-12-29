type PasskeyErrorOptions = ErrorOptions & {
  /** The device's own name for the failure. */
  code?: string;
}

/**
 * Why the device gave no passkey: `cancelled` by the user, `duplicate` when it already has one for the account, `refused`
 * when a browser does not say whether the user cancelled, waited too long, or was never asked.
 */
type PasskeyFailure = 'cancelled' | 'duplicate' | 'failed' | 'refused' | 'unsupported'

class PasskeyError extends Error {

  public readonly code?: string

  public override readonly name = 'PasskeyError'

  public readonly reason: PasskeyFailure

  public constructor(reason: PasskeyFailure, options?: PasskeyErrorOptions) {
    super(`The device gave no passkey: ${reason}`, options)
    this.code = options?.code
    this.reason = reason
  }

}

export { PasskeyError }
export type { PasskeyFailure }
