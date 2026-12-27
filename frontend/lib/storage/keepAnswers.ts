import type { Query } from '@tanstack/react-query'
import type { PersistedClient } from '@tanstack/react-query-persist-client'

/**
 * Whether a query has something worth saving for the next launch. React Query's own rule saves only
 * the ones whose last request worked, so opening the app offline once, where every refresh fails,
 * would erase everything saved and leave the second offline launch with nothing to show.
 */
export function hasAnswer(query: Pick<Query, 'state'>): boolean {
  return query.state.data !== undefined
}

/** Saves those as plain old answers: the failure belongs to this launch, and the next one asks afresh. */
export function keepAnswers(snapshot: PersistedClient): PersistedClient {
  return {
    ...snapshot,
    clientState: {
      ...snapshot.clientState,
      queries: snapshot.clientState.queries.map((query) =>
        query.state.status === 'error'
          ? { ...query, state: { ...query.state, status: 'success', error: null, fetchFailureCount: 0, fetchFailureReason: null, isInvalidated: true } }
          : query,
      ),
    },
  }
}
