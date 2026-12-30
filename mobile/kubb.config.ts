import { adapterOas } from '@kubb/adapter-oas'
import { pluginFetch } from '@kubb/plugin-fetch'
import { pluginReactQuery } from '@kubb/plugin-react-query'
import { pluginTs } from '@kubb/plugin-ts'
import { defineConfig } from 'kubb/config'

// The routes and schemas of the administration site, which has its own client.
const exclude = [
  { pattern: 'admin', type: 'tag' as const },
  {
    pattern: /^(?:AccountRequiredProblem|Admin.*|AllergenPresence|Ingredient(?:Diet|InUseProblem|Kind|NameProblem|Review)|OwnAccountProblem|UserKind)$/u,
    type: 'schemaName' as const,
  },
]

export default defineConfig({
  adapter: adapterOas({ integerType: 'number' }),
  input: '../backend/openapi.json',
  // `clean` empties the folder first, so a schema removed from the contract leaves no file behind.
  output: { clean: true, path: './src/services/api/gen' },
  plugins: [pluginTs({ exclude }), pluginFetch({ exclude }), pluginReactQuery({ exclude })],
})
