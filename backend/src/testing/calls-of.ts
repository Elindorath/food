// Names of the called methods of `repository`, in the order of the calls.
const callsOf = (repository: { [name: string]: { mock: { invocationCallOrder: number[]; }; }; }) => {
  return Object.entries(repository)
    .flatMap(([name, method]) => {
      return method.mock.invocationCallOrder.map((order) => {
        return { name, order }
      })
    })
    .toSorted((first, second) => {
      return first.order - second.order
    })
    .map(({ name }) => {
      return name
    })
}

export { callsOf }
