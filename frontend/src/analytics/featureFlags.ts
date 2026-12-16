import posthog from 'posthog-js'
import { useSyncExternalStore } from 'react'

// Feature flag keys live here so every caller uses the same string as PostHog.
export const FEATURE_FLAGS = {
  // AI chat (Ask AI page and nav item). Planned to become a paid feature.
  aiAnalyst: 'ai-analyst',
} as const

export type FeatureFlagKey = (typeof FEATURE_FLAGS)[keyof typeof FEATURE_FLAGS]

// A completed response can omit a flag. That means disabled, not still loading.
let flagsResolved = false

export const featureFlagStore = {
  isFeatureEnabled(key: FeatureFlagKey): boolean | undefined {
    if (!posthog.__loaded) return false
    const enabled = posthog.isFeatureEnabled(key)
    return enabled ?? (flagsResolved ? false : undefined)
  },
  subscribe(listener: () => void): () => void {
    // Notify React when flags load or change; return PostHog's unsubscribe function.
    return posthog.onFeatureFlags(() => {
      flagsResolved = true
      listener()
    })
  },
}

/** Undefined means loading; true/false means the flag has been evaluated. */
export function useFeatureFlag(key: FeatureFlagKey): boolean | undefined {
  return useSyncExternalStore(
    featureFlagStore.subscribe,
    () => featureFlagStore.isFeatureEnabled(key),
    // Wait for the client to evaluate flags before choosing a route.
    () => undefined,
  )
}
