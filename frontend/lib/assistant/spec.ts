import { buildAssistantLibrary, promptOptions, type AssistantViews } from './schema'

/**
 * The library with nothing to draw it, for `npm run generate:assistant` to turn into the backend's
 * spec. The generator runs in Node, where React Native can't load.
 */
const noViews = new Proxy({} as AssistantViews, { get: () => () => null })

export const library = buildAssistantLibrary(noViews)
export { promptOptions }
