import { buildAssistantLibrary } from '@/lib/assistant/schema'
import { assistantViews } from './blocks'

/** The assistant's components, ready to draw. Built once: the renderer caches its parser by it. */
export const assistantLibrary = buildAssistantLibrary(assistantViews)
