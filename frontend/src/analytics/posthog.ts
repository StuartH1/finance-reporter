import posthog, { type LogAttributes } from 'posthog-js'

const MISSING_CONFIG_MESSAGE = (name: string) =>
  `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`

// AI chat inputs (Ask AI page and analyst widget): typed words are recorded, digits are masked.
// Every other input is fully masked.
const AI_CHAT_INPUTS = '.chat-input-row, .analyst-input-row'

const maskDigits = (text: string) => text.replace(/\d/g, '*')

export function initPostHog(): void {
  const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
  const host = import.meta.env.VITE_POSTHOG_HOST

  if (!token || !host) {
    if (import.meta.env.DEV) {
      throw new Error(
        MISSING_CONFIG_MESSAGE(!token ? 'VITE_POSTHOG_PROJECT_TOKEN' : 'VITE_POSTHOG_HOST'),
      )
    }
    return
  }

  posthog.init(token, {
    api_host: host,
    defaults: '2026-08-30',
    // Uncaught errors and unhandled promise rejections (window.onerror / onunhandledrejection)
    capture_exceptions: true,
    // Finance app: mask every input, and every digit in page text, in session recordings.
    // Labels and navigation stay readable; amounts, balances, dates, and reference numbers do not.
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      maskTextFn: maskDigits,
      maskInputFn: (text, element) =>
        element?.closest(AI_CHAT_INPUTS) ? maskDigits(text) : '*'.repeat(text.length),
    },
    // Autocapture must not collect element text or attributes (amounts, merchants).
    mask_all_text: true,
    mask_all_element_attributes: true,
    // Only lines sent through logLine() / posthog.logger are exported; console capture is left off
    // so the app's existing logs are not forwarded.
    logs: {
      serviceName: 'finance-reporter-frontend',
      environment: import.meta.env.MODE,
    },
  })
}

// Dedicated PostHog log line: a no-op when PostHog was not initialised, and never throws.
// Attributes must be non-sensitive (no tokens, request bodies, or user data).
export function logLine(
  level: 'info' | 'warn' | 'error',
  message: string,
  attributes?: LogAttributes,
): void {
  try {
    if (!posthog.__loaded) return
    posthog.logger[level](message, attributes)
  } catch {
    // Logging must never break the app.
  }
}

// Safe capture: a no-op when PostHog was not initialised, and never throws.
export function captureEvent(event: string, properties?: Record<string, unknown>): void {
  try {
    if (!posthog.__loaded) return
    posthog.capture(event, properties)
  } catch {
    // Analytics must never break the app.
  }
}

// React 19 root hook: errors an error boundary caught never reach window.onerror.
// A no-op when PostHog was not initialised, and never throws.
export function captureReactCaughtError(
  error: unknown,
  errorInfo: { componentStack?: string | undefined },
): void {
  console.error(error)
  try {
    if (!posthog.__loaded) return
    posthog.captureException(error, {
      component_stack: errorInfo.componentStack,
      handled_by: 'react_error_boundary',
    })
  } catch {
    // Analytics must never break the app.
  }
}
