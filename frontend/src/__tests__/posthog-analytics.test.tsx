import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnalyticsProvider } from '../analytics/AnalyticsProvider'
import {
  captureEvent,
  identifyUser,
  isPostHogConfigured,
  PH_MASK_SELECTOR,
  resetAnalytics,
  scrubSensitiveText,
} from '../analytics/posthog'
import NewDashboardWidget from '../components/NewDashboardWidget'

describe('PostHog analytics', () => {
  it('stays inert when the project key is unset', () => {
    expect(isPostHogConfigured()).toBe(false)
    expect(() => captureEvent('statement_uploaded', { file_count: 1 })).not.toThrow()
    expect(() => identifyUser('local-dev-user', { authMode: 'local' })).not.toThrow()
    expect(() => resetAnalytics()).not.toThrow()
  })

  it('scrubs amounts and long account numbers from autocapture text', () => {
    expect(scrubSensitiveText('Spent $1,234.50 at ACME 123456789')).toBe(
      'Spent [amount] at ACME [account]',
    )
    expect(scrubSensitiveText('March 2026 ended +$1,700')).toBe('March 2026 ended +[amount]')
  })

  it('masks replay text with the ph-mask selector', () => {
    expect(PH_MASK_SELECTOR).toContain('.ph-mask')
    expect(PH_MASK_SELECTOR).toContain('[data-ph-mask]')
  })

  it('hides the dashboard flag widget when PostHog is unconfigured', () => {
    const html = renderToStaticMarkup(
      <AnalyticsProvider>
        <NewDashboardWidget />
      </AnalyticsProvider>,
    )
    expect(html).not.toContain('new-dashboard-widget')
    expect(html).not.toContain('Monthly checkup tip')
  })
})
