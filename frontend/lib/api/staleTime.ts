/**
 * How long to reuse data that changes only when the user edits it in this app: categories, mappings,
 * account order, linked institutions, Plaid keys. Every such edit updates or invalidates its own list,
 * so the only thing an hour can hide is an edit made on another device, and pull-to-refresh fetches
 * those too (usePullToRefresh). Everything else keeps the app-wide minute.
 */
export const RARELY_CHANGES_MS = 60 * 60 * 1000
