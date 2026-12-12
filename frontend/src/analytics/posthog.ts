import posthog, { type CaptureResult, type PostHog } from 'posthog-js'

/** CSS selector for session-replay text masking. Elements also set data-ph-mask. */
export const PH_MASK_SELECTOR = '.ph-mask, [data-ph-mask]'

export const NEW_DASHBOARD_WIDGET_FLAG = 'new-dashboard-widget'

/** Matches backend DEV_USER_ID when auth is disabled. */
export const DEFAULT_LOCAL_DISTINCT_ID = 'local-dev-user'

const POSTHOG_HOST_DEFAULT = 'https://us.i.posthog.com'

let initialized = false
let identifiedId: string | null = null

export function posthogKey(): string {
  return (import.meta.env.VITE_POSTHOG_KEY ?? '').trim()
}

export function posthogHost(): string {
  const host = (import.meta.env.VITE_POSTHOG_HOST ?? '').trim()
  return host || POSTHOG_HOST_DEFAULT
}

export function isPostHogConfigured(): boolean {
  return posthogKey().length > 0
}

export function localDistinctId(): string {
  const configured = (import.meta.env.VITE_DEV_USER_ID ?? '').trim()
  return configured || DEFAULT_LOCAL_DISTINCT_ID
}

/** Replace dollar amounts and long account-like digit runs in autocapture text. */
export function scrubSensitiveText(value: string): string {
  return value.replace(/\$\s?-?[\d,]+(?:\.\d+)?/g, '[amount]').replace(/\b\d{8,}\b/g, '[account]')
}

const AUTO_CAPTURE_TEXT_KEYS = ['$el_text', '$selected_content', '$elements_chain'] as const

export function scrubCaptureResult(event: CaptureResult): CaptureResult {
  for (const key of AUTO_CAPTURE_TEXT_KEYS) {
    const value = event.properties[key]
    if (typeof value === 'string') {
      event.properties[key] = scrubSensitiveText(value)
    }
  }
  return event
}

function browserClient(): PostHog | null {
  if (typeof window === 'undefined') return null
  if (typeof posthog?.init !== 'function' || typeof posthog.capture !== 'function') return null
  return posthog
}

/**
 * Initialize PostHog once. Safe to call when the key is missing: nothing is sent.
 * capture_pageview stays off here; AnalyticsPageview records SPA navigations.
 */
export function initPostHog(): PostHog | null {
  const client = browserClient()
  if (!client || !isPostHogConfigured()) return null
  if (initialized) return client

  client.init(posthogKey(), {
    api_host: posthogHost(),
    // History-aware defaults. Pageviews themselves are captured from React Router
    // so query-string report changes are included. See AnalyticsPageview.
    defaults: '2025-05-24',
    autocapture: true,
    capture_pageview: false,
    capture_pageleave: true,
    disable_session_recording: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: PH_MASK_SELECTOR,
      recordBody: false,
      recordHeaders: false,
    },
    before_send: scrubCaptureResult,
    loaded: (loadedClient) => {
      loadedClient.startSessionRecording(true)
    },
  })
  initialized = true
  return client
}

export function getPostHog(): PostHog | null {
  if (!initialized) return null
  return browserClient()
}

export function captureEvent(
  event: string,
  properties?: Record<string, string | number | boolean | null>,
): void {
  const client = getPostHog()
  if (!client) return
  client.capture(event, properties)
}

export function identifyUser(
  distinctId: string,
  properties?: { email?: string | undefined; authMode?: 'cognito' | 'local' | undefined },
): void {
  const client = getPostHog()
  if (!client || !distinctId || identifiedId === distinctId) return
  identifiedId = distinctId

  const person: Record<string, string> = {}
  if (properties?.email) person.email = properties.email
  if (properties?.authMode) person.auth_mode = properties.authMode
  client.identify(distinctId, person)
  client.capture('user_signed_in', {
    auth_mode: properties?.authMode ?? 'cognito',
  })
}

export function resetAnalytics(): void {
  identifiedId = null
  const client = getPostHog()
  if (!client) return
  client.reset()
}
