import { Test } from '@nestjs/testing'

import type { Provider, Type } from '@nestjs/common'

// `service`, built by Nest with `providers` for its dependencies.
const compileService = async <T>(service: Type<T>, providers: Provider[]): Promise<T> => {
  const testingModule = await Test.createTestingModule({ providers: [service, ...providers] }).compile()

  return testingModule.get(service)
}

export { compileService }
