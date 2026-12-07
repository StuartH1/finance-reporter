import { PostHogProvider, usePostHog } from 'posthog-js/react'
import { type ReactNode, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { initPostHog, isPostHogConfigured } from './posthog'

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  if (!isPostHogConfigured() || typeof window === 'undefined') {
    return children
  }

  const client = initPostHog()
  if (!client) return children

  return <PostHogProvider client={client}>{children}</PostHogProvider>
}

/**
 * Records a pageview on every React Router URL change, including SPA navigations
 * that only replace history state. Automatic capture is disabled so these are
 * not double-counted.
 */
export function AnalyticsPageview() {
  const location = useLocation()
  const client = usePostHog()

  useEffect(() => {
    if (!client) return
    client.capture('$pageview', {
      $current_url: `${window.location.origin}${location.pathname}${location.search}`,
    })
  }, [client, location.pathname, location.search])

  return null
}
