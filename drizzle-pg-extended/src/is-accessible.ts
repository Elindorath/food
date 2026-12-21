import { access } from 'node:fs/promises'

// Whether a file or a folder exists at `file`.
export async function isAccessible(file: string) {
  try {
    await access(file)

    return true
  } catch {
    return false
  }
}
