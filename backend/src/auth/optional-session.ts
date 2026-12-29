import { Reflector } from '@nestjs/core'

// Marks a route reachable without a session, that still reads the one it is given: a wrong token is refused.
const optionalSession = Reflector.createDecorator<boolean>({
  transform: () => {
    return true
  },
})

export { optionalSession }
