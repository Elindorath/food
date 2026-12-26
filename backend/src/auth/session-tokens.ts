import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const VERIFIER_BYTES = 32
const tokenPattern = /^(?<sessionId>[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\.(?<verifier>[\w-]+)$/u

// A fast hash suffices for a 256-bit random value (OWASP Session Management Cheat Sheet).
const computeHash = (value: string) => {
  return createHash('sha256').update(value)
    .digest()
}

const createVerifier = () => {
  const verifier = randomBytes(VERIFIER_BYTES).toBase64({ alphabet: 'base64url', omitPadding: true })

  return { hash: computeHash(verifier), verifier }
}

// A token is `<session id>.<verifier>`: the id finds the session, only the hash of the verifier is stored.
const formatToken = (sessionId: string, verifier: string) => {
  return `${sessionId}.${verifier}`
}

const isVerifierOf = (verifier: string, hash: Uint8Array | null) => {
  return hash !== null && timingSafeEqual(computeHash(verifier), hash)
}

// `undefined` for a malformed token.
const parseToken = (token: string) => {
  const { sessionId, verifier } = tokenPattern.exec(token)?.groups ?? {}
  const isWellFormed = sessionId !== undefined && verifier !== undefined

  return isWellFormed ? { sessionId, verifier } : undefined
}

export { computeHash, createVerifier, formatToken, isVerifierOf, parseToken }
