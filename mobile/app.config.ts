import { env } from 'node:process'

import type { ConfigContext, ExpoConfig } from 'expo/config'

/**
 * `app.json`, and the domain that owns the passkeys: iOS only gives them to an app the domain names. Without
 * `PASSKEY_DOMAIN`, the app builds and works, except for the passkeys.
 */
const createConfig = ({ config }: ConfigContext): ExpoConfig => {
  const { PASSKEY_DOMAIN: domain = '' } = env

  return {
    ...config,
    name: config.name ?? '',
    // cspell:words webcredentials
    ios: { ...config.ios, associatedDomains: domain === '' ? [] : [`webcredentials:${domain}`] },
    slug: config.slug ?? '',
  }
}

export default createConfig
