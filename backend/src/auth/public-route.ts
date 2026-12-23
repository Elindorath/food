import { Reflector } from '@nestjs/core'

// Marks a route or a controller reachable without a session.
const publicRoute = Reflector.createDecorator<boolean>({
  transform: () => {
    return true
  },
})

export { publicRoute }
