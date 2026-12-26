type SessionPrincipal = { sessionId: string; userId: string; }

// Session of the requests without token in development. It is not stored.
const DEVELOPMENT_SESSION_ID = 'development'

export { DEVELOPMENT_SESSION_ID }
export type { SessionPrincipal }
