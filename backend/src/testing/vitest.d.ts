declare module 'vitest' {
  // Values the global setup of the e2e tests hands to them.
  export interface ProvidedContext {
    database: { database: string; host: string; password: string; port: number; username: string; };
  }
}

export {}
