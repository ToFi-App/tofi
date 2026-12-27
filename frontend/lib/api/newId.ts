/**
 * An id for a row the app is about to create, so it can be shown and used before the server answers.
 * On a phone it comes from Expo's own native module, which every build already has: the JavaScript
 * engine there has no `crypto`.
 */
export function newId(): string {
  return globalThis.expo?.uuidv4?.() ?? crypto.randomUUID()
}
