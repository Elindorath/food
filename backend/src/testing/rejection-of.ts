// The error `promise` rejects with; `undefined` if it resolves.
const rejectionOf = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return error
  }

  return undefined
}

export { rejectionOf }
