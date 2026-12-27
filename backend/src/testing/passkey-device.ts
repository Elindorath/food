import { Buffer } from 'node:buffer'
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'

import { isoCBOR } from '@simplewebauthn/server/helpers'

type DeviceOptions = { isUserVerified?: boolean; origin?: string; }

const RP_ID = 'food.example'
const ORIGIN = 'https://food.example'
const CREDENTIAL_ID_LENGTH = 16
const AAGUID_LENGTH = 16

// cspell:words CBOR webauthn
/* eslint-disable @typescript-eslint/no-magic-numbers, no-bitwise -- Codes and flags of WebAuthn and COSE. */
const FLAGS = { attestedData: 0x40, backedUp: 0x18, userPresent: 0x01, userVerified: 0x04 }

// A phone that holds one synced passkey (ES256, `none` attestation), whose counter stays 0.
const createPasskeyDevice = ({ isUserVerified = true, origin = ORIGIN }: DeviceOptions = {}) => {
  // eslint-disable-next-line n/no-sync -- A test may wait for a key.
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const { x = '', y = '' } = publicKey.export({ format: 'jwk' })
  const credentialId = randomBytes(CREDENTIAL_ID_LENGTH)
  const flags = FLAGS.userPresent | FLAGS.backedUp | (isUserVerified ? FLAGS.userVerified : 0)
  const members = { id: toBase64url(credentialId), rawId: toBase64url(credentialId), clientExtensionResults: {}, type: 'public-key' }

  const clientData = (type: string, challenge: string) => {
    return Buffer.from(JSON.stringify({ challenge, crossOrigin: false, origin, type }))
  }

  const authenticatorData = (extraFlags: number, attestedData: Uint8Array) => {
    return Buffer.concat([sha256(RP_ID), Buffer.from([flags | extraFlags]), Buffer.alloc(4), attestedData])
  }

  return {
    authenticate: (challenge: string) => {
      const clientDataBytes = clientData('webauthn.get', challenge)
      const authenticator = authenticatorData(0, Buffer.alloc(0))

      return {
        ...members,
        response: {
          authenticatorData: toBase64url(authenticator),
          clientDataJSON: toBase64url(clientDataBytes),
          signature: toBase64url(sign('sha256', Buffer.concat([authenticator, sha256(clientDataBytes)]), privateKey)),
        },
      }
    },
    register: (challenge: string) => {
      const publicKeyBytes = isoCBOR.encode(new Map<number, number | Uint8Array>([
        [-3, Uint8Array.fromBase64(y, { alphabet: 'base64url' })],
        [-2, Uint8Array.fromBase64(x, { alphabet: 'base64url' })],
        [-1, 1],
        [1, 2],
        [3, -7],
      ]))
      const attestedData = Buffer.concat([Buffer.alloc(AAGUID_LENGTH), uint16(CREDENTIAL_ID_LENGTH), credentialId, publicKeyBytes])
      const attestation = new Map<string, string | Map<string, string> | Uint8Array>([
        ['attStmt', new Map<string, string>()],
        ['authData', new Uint8Array(authenticatorData(FLAGS.attestedData, attestedData))],
        ['fmt', 'none'],
      ])

      return {
        ...members,
        response: {
          attestationObject: toBase64url(isoCBOR.encode(attestation)),
          clientDataJSON: toBase64url(clientData('webauthn.create', challenge)),
          transports: ['internal', 'hybrid'],
        },
      }
    },
  }
}

const sha256 = (value: string | Uint8Array) => {
  return createHash('sha256').update(value)
    .digest()
}

const toBase64url = (bytes: Uint8Array) => {
  return bytes.toBase64({ alphabet: 'base64url', omitPadding: true })
}

const uint16 = (value: number) => {
  const bytes = Buffer.alloc(2)

  bytes.writeUInt16BE(value)

  return bytes
}
/* eslint-enable @typescript-eslint/no-magic-numbers, no-bitwise */

export { createPasskeyDevice, ORIGIN, RP_ID }
