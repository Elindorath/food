/** The version of a document read, which `If-Match` sends back. */
export const requireEtag = (headers: { get: (header: 'ETag') => string | null | undefined; }) => {
  const etag = headers.get('ETag')

  if (etag === null || etag === undefined) {
    throw new TypeError('The document came without an ETag')
  }

  return etag
}
