/*
 * Hermes lacks Intl.Locale, Intl.PluralRules (needed by Lingui's plurals), Intl.ListFormat and Temporal.
 * Each polyfill installs its API only where it is missing; the order follows their dependencies.
 * Temporal comes last, as it wraps the `Intl.DateTimeFormat` it finds to format Temporal objects.
 */
import '@formatjs/intl-getcanonicallocales/polyfill.js'
import '@formatjs/intl-locale/polyfill.js'
import '@formatjs/intl-pluralrules/polyfill.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/fr.js'
import '@formatjs/intl-listformat/polyfill.js'
import '@formatjs/intl-listformat/locale-data/en.js'
import '@formatjs/intl-listformat/locale-data/fr.js'
import 'temporal-polyfill/global'
