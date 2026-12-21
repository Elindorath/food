declare module 'pg/lib/utils.js' {
  import type { Buffer } from 'node:buffer'

  const utilities: {

    /** `value` as node-postgres sends it as a parameter: text, bytes, or `null`. */
    prepareValue: (value: unknown) => string | Buffer | null;
  }

  export default utilities
}
