import { adapterOas } from '@kubb/adapter-oas'
import { pluginFetch } from '@kubb/plugin-fetch'
import { pluginTs } from '@kubb/plugin-ts'
import { defineConfig } from 'kubb/config'

// The routes of the administration, and those of the app it needs too.
const include = [
  { pattern: 'admin', type: 'tag' as const },
  {
    pattern: /^(?:createIngredient|createSession|createSessionOptions|deleteCurrentSession|getRecipe|listAisleKinds|listDishTypes|listIngredients|listUnits|refreshSession)$/u,
    type: 'operationId' as const,
  },
]

export default defineConfig({
  adapter: adapterOas({ integerType: 'number' }),
  input: '../backend/openapi.json',
  // `clean` empties the folder first, so a schema removed from the contract leaves no file behind.
  output: { clean: true, path: './src/api/gen' },
  plugins: [pluginTs(), pluginFetch({ include })],
})
