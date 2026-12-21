import { Platform } from 'react-native'

/*
 * API Configuration
 * The Android emulator reaches the development machine at 10.0.2.2.
 */
// eslint-disable-next-line unicorn/string-content, sonarjs/no-clear-text-protocols -- The local development API serves HTTP
const DEFAULT_API_BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:10000' : 'http://localhost:10000'

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_BASE_URL

// App Constants
const APP_NAME = 'Food Recipes'

// Pagination
const DEFAULT_PAGE_SIZE = 20

// Recipe Constants
const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5
const MIN_RATING = 1
const MAX_RATING = 5

export { API_BASE_URL, APP_NAME, DEFAULT_PAGE_SIZE, MAX_DIFFICULTY, MAX_RATING, MIN_DIFFICULTY, MIN_RATING }
