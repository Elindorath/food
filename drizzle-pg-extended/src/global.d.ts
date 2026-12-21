// `Iterator.concat()` (ES2026), which Node provides and TypeScript's libs don't declare yet.
declare global {
  interface IteratorConstructor {
    concat: <T>(...iterables: Array<Iterable<T, unknown, undefined>>) => IteratorObject<T, undefined>;
  }
}

export {}
