/** Why the device gave no passkey: `cancelled` by the user, `duplicate` when it already has one for the account. */
type PasskeyFailure = 'cancelled' | 'duplicate' | 'failed' | 'unsupported'

class PasskeyError extends Error {

  public override readonly name = 'PasskeyError'

  public readonly reason: PasskeyFailure

  public constructor(reason: PasskeyFailure, options?: ErrorOptions) {
    super(`The device gave no passkey: ${reason}`, options)
    this.reason = reason
  }

}

export { PasskeyError }
export type { PasskeyFailure }
