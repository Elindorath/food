import { fileURLToPath, URL } from 'node:url'

import elindorathPlugin from '@elindorath/eslint-plugin'
import { defineConfig, includeIgnoreFile } from 'eslint/config'

import type { Linter } from 'eslint'

const ERROR = 'error'
const OFF = 'off'

const TYPESCRIPT_FILES = ['**/*.ts', '**/*.tsx', '**/*.mts']
const LIBRARIES = ['react', 'react-compiler', 'react-native', 'storybook'] as const

const gitignorePath = fileURLToPath(new URL('../.gitignore', import.meta.url))

const projectConfigs = elindorathPlugin.defineProject({
  environment: ['native'],
  files: TYPESCRIPT_FILES,
  layout: true,
  library: [...LIBRARIES],
  overrides: [
    { environment: ['node'], files: ['*.config.ts', '*.config.mts'], fileType: 'tooling', library: [] },
    {
      files: ['src/index.ts'],
      fileType: 'entrypoint',
      rules: {
        // OFF as an entry point re-exports every module of its package
        'import-x/max-dependencies': [OFF],
      },
    },
    {
      files: ['src/atoms/icon/icon.tsx'],
      rules: {
        // OFF as each icon is imported from its own module
        'import-x/max-dependencies': [OFF],
      },
    },
    { files: ['src/**/*.stories.tsx'], fileType: 'story' },
    {
      files: ['src/**/*.styles.ts'],
      rules: {
        // OFF as a style sheet declares its variants as data, whose length is no sign of complexity
        'sonarjs/max-lines-per-function': [OFF],
      },
    },
  ],
  project: { root: import.meta.dirname },
  syntax: ['typescript', 'jsx'],
})
const [projectConfig = {}] = projectConfigs

// Names that libraries impose, on top of the plugin's list
function allowNames(names: { [name: string]: true; }) {
  const rule = 'unicorn/name-replacements'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const pluginNames = (typeof options === 'object' && 'allowList' in options) ? options.allowList : undefined

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    allowList: { ...(typeof pluginNames === 'object' && pluginNames), ...names },
  })
}

// Property names that libraries impose, on top of the plugin's formats
function allowPropertyNames(...names: string[]): Linter.RuleEntry {
  const [, ...options] = elindorathPlugin.utilities.getRuleConfig('@typescript-eslint/naming-convention', projectConfig)

  return [ERROR, {
    selector: 'objectLiteralProperty',
    filter: { match: true, regex: `^(${names.join('|')})$` },
    format: null,
  }, ...options]
}

// Library components that take a `style` prop, on top of the plugin's React Native ones
function allowStyleFor(components: string[]) {
  const rule = 'react/forbid-component-props'
  const [, options] = elindorathPlugin.utilities.getRuleConfig(rule, projectConfig)
  const forbiddenProps: unknown[] = (typeof options === 'object' && 'forbid' in options && Array.isArray(options.forbid)) ? options.forbid : []

  return elindorathPlugin.utilities.getRuleConfigOverride(rule, projectConfig, {
    forbid: forbiddenProps.map((forbidden) => {
      if (typeof forbidden !== 'object' || !forbidden || !('propName' in forbidden) || forbidden.propName !== 'style') {
        return forbidden
      }

      const allowedFor: unknown[] = ('allowedFor' in forbidden && Array.isArray(forbidden.allowedFor)) ? forbidden.allowedFor : []

      return { ...forbidden, allowedFor: [...allowedFor, ...components] }
    }),
  })
}

// Storybook reads its configuration with its own TypeScript settings
const storybookConfigs = elindorathPlugin.defineProject({
  environment: ['browser'],
  files: ['.storybook/**/*.ts', '.storybook/**/*.tsx'],
  fileType: 'tooling',
  layout: true,
  library: [...LIBRARIES],
  overrides: [{ environment: ['node'], files: ['.storybook/main.ts'], library: ['storybook'] }],
  project: { root: import.meta.dirname, tsconfig: '.storybook/tsconfig.json' },
  syntax: ['typescript', 'jsx'],
})

const jsonConfigs = elindorathPlugin.defineProject({
  files: ['**/*.json'],
  language: 'json',
  layout: true,
  overrides: [{
    files: ['**/package.json'],
    fileType: 'package-json',
    rules: {
      // OFF as it rejects Yarn's `portal:` protocol, which links @elindorath/eslint-plugin
      'package-json/valid-devDependencies': [OFF],
    },
  }],
})

const markdownConfigs = elindorathPlugin.defineProject({ files: ['**/*.md'], language: 'markdown', layout: true })

export default defineConfig(
  includeIgnoreFile(gitignorePath, 'Imported .gitignore patterns'),
  ...projectConfigs,
  ...storybookConfigs,
  ...jsonConfigs,
  ...markdownConfigs,
  // The code blocks of a Markdown file are excerpts and examples
  { ignores: ['**/*.md/**'] },
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      '@typescript-eslint/naming-convention': allowPropertyNames(
        // Unistyles keys for the styles that only apply on the web, and their pseudo-classes
        '_web',
        '_active',
        '_hover',
        // `KeyboardEvent.key` values
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'End',
        'Home',
      ),
    },
  },
  {
    files: ['**/*.tsx'],
    rules: {
      'react-native/no-raw-text': elindorathPlugin.utilities.getRuleConfigOverride('react-native/no-raw-text', projectConfig, {
        // React Native's `Text` under another name, and design-system components that render their children in a `Text`
        skip: ['RNText', 'Badge', 'Button', 'InputChip', 'ListItem', 'NumberedItem', 'OverlayBadge', 'SelectableItem', 'Tag'],
      }),
      'react/forbid-component-props': allowStyleFor([
        // React Native's components under another name
        'RNImage',
        'RNText',
        'RNView',
        'BlurView',
        'BottomSheetBackdrop',
        'BottomSheetModal',
        // `TextInput` or `BottomSheetTextInput`, depending on whether the input is in a bottom sheet
        'Field',
        'GestureHandlerRootView',
      ]),
    },
  },
  {
    files: TYPESCRIPT_FILES,
    rules: {
      'unicorn/name-replacements': allowNames({
        // Storybook story fields
        args: true,
        argTypes: true,
        // Option of Storybook's Vitest plugin
        configDir: true,
        // Storybook parameter
        docs: true,
        // Vite option
        optimizeDeps: true,
        // react-docgen-typescript option
        propFilter: true,
      }),
      // OFF as React uses `null`
      'unicorn/no-null': OFF,
    },
  },
)
