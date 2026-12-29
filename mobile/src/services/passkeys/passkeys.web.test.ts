import { describe, expect, it, onTestFinished, vi } from 'vitest'

import type { PasskeyCreationOptions } from '../api/gen/types/PasskeyCreationOptions'

import { createPasskey } from './passkeys.web'

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The stubbed browser does not read them
const options = {} as PasskeyCreationOptions

/** A browser of an iPhone, where `Error.isError` is false for a `DOMException`, that throws `error`. */
const stubBrowser = (error: Error) => {
  onTestFinished(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  vi.spyOn(Error, 'isError').mockReturnValue(false)
  vi.stubGlobal('PublicKeyCredential', { parseCreationOptionsFromJSON: vi.fn<() => object>(() => {
    return {}
  }) })
  vi.stubGlobal('navigator', { credentials: { create: vi.fn<() => Promise<never>>().mockRejectedValue(error) } })
}

describe('passkeys, in a browser', () => {
  it.for([
    { name: 'InvalidStateError', reason: 'duplicate' },
    { name: 'NotAllowedError', reason: 'refused' },
    { name: 'NotSupportedError', reason: 'unsupported' },
    { name: 'SecurityError', reason: 'failed' },
  ])('should read $name as $reason', async ({ name, reason }) => {
    expect.assertions(1)

    stubBrowser(new DOMException('No passkey', name))

    await expect(createPasskey(options)).rejects.toMatchObject({ code: name, reason })
  })
})
