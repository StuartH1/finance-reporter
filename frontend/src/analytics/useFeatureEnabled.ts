import { usePostHog } from 'posthog-js/react'
import { useEffect, useState } from 'react'

/**
 * Read a PostHog feature flag. Returns `fallback` when PostHog is not
 * configured, the flag has not loaded, or the flag is off.
 */
export function useFeatureEnabled(flag: string, fallback = false): boolean {
  const client = usePostHog()
  const [enabled, setEnabled] = useState(fallback)

  useEffect(() => {
    if (!client) {
      setEnabled(fallback)
      return
    }

    const apply = () => {
      const value = client.isFeatureEnabled(flag)
      setEnabled(typeof value === 'boolean' ? value : fallback)
    }

    apply()
    const unsubscribe = client.onFeatureFlags(apply)
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [client, flag, fallback])

  return enabled
}
