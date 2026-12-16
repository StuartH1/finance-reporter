// Guards against: on a cold load (empty storage, so no cached flags), PostHog has not
// answered yet and useFeatureFlag('ai-analyst') returns false. App.tsx treats that false
// as "off" and renders <Navigate to="/" replace /> for /chat, so a user who HAS the flag
// and opens /chat directly (or refreshes it) is sent to the dashboard before the flags
// arrive. Expected behaviour: while flags are still loading, do not redirect; redirect
// only once the flag is known to be off.
import { expect, type Page, test } from '@playwright/test'

const FLAG_KEY = 'ai-analyst'
// Slow enough that the app renders /chat before PostHog answers.
const FLAGS_DELAY_MS = 1500

// The dashboard URL is "/" plus a query string (e.g. "/?report=pnl"), so allow an optional "?...".
const CHAT_URL = /\/chat(\?|$)/
const DASHBOARD_URL = /localhost:5173\/(\?|$)/

type FlagsMock = {
  /** How many flags requests have been answered (or failed) so far. */
  answered: () => number
  /** Resolves once the first flags response has been sent to the app. */
  firstAnswer: Promise<void>
}

/** Pretend PostHog says whether ai-analyst is on, answering after delayMs, or make the flags request fail. */
async function mockAiAnalystFlag(
  page: Page,
  {
    enabled,
    delayMs = FLAGS_DELAY_MS,
    failure,
  }: {
    enabled: boolean
    delayMs?: number
    // Make every flags attempt fail: 'abort' = network error / ad blocker, 'server-error' = HTTP 500.
    failure?: 'abort' | 'server-error'
  },
): Promise<FlagsMock> {
  let answered = 0
  let markAnswered: () => void = () => {}
  const firstAnswer = new Promise<void>((resolve) => {
    markAnswered = resolve
  })
  // posthog-js asks for flags at /flags/?v=2 (older versions used /decide/).
  await page.route(/\/flags\/?\?|\/decide\/?\?/, async (route) => {
    if (failure) {
      // Fail every attempt, including posthog-js retries.
      if (failure === 'abort') await route.abort('failed')
      else await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
      answered++
      markAnswered()
      return
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        featureFlags: { [FLAG_KEY]: enabled },
        featureFlagPayloads: {},
        flags: {
          [FLAG_KEY]: {
            key: FLAG_KEY,
            enabled,
            variant: null,
            metadata: { id: 1, version: 1 },
            reason: {},
          },
        },
        errorsWhileComputingFlags: false,
        requestId: 'e2e',
      }),
    })
    answered++
    markAnswered()
  })
  return { answered: () => answered, firstAnswer }
}

test.beforeEach(async ({ page }) => {
  // Demo mode skips the Cognito sign-in screen. addInitScript runs before app code on every load.
  await page.addInitScript(() => {
    window.localStorage.setItem('finance-reporter.demo_mode', 'true')
  })
})

const askAiLinks = (page: Page) => page.getByRole('link', { name: 'Ask AI' })
const chatHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Ask AI' })

test('flag on: cold direct load of /chat stays on the chat page', async ({ page }) => {
  await mockAiAnalystFlag(page, { enabled: true })

  await page.goto('/chat')

  await expect(page.getByRole('region', { name: 'Loading page' })).toBeVisible()
  await expect(page).toHaveURL(CHAT_URL)
  await expect(askAiLinks(page)).toHaveCount(0)
  await expect(chatHeading(page)).toHaveCount(0)

  // Once flags arrive, Ask AI shows up in the nav, which proves the flag was read as on.
  await expect(askAiLinks(page).first()).toBeVisible({ timeout: 10_000 })
  // The user has the flag, so they must still be on /chat and see the chat page.
  await expect(page).toHaveURL(CHAT_URL)
  await expect(chatHeading(page)).toBeVisible()
})

test('flag on: warm load, visit / first, then /chat stays on the chat page', async ({ page }) => {
  const flags = await mockAiAnalystFlag(page, { enabled: true })

  await page.goto('/')
  await expect(askAiLinks(page).first()).toBeVisible({ timeout: 10_000 })
  expect(flags.answered()).toBeGreaterThan(0)

  // Full reload of /chat, like typing it in the address bar; flags are now cached.
  await page.goto('/chat')
  await expect(chatHeading(page)).toBeVisible({ timeout: 10_000 })
  await expect(page).toHaveURL(CHAT_URL)
})

test('flag off: direct load of /chat redirects to / and hides Ask AI', async ({ page }) => {
  const flags = await mockAiAnalystFlag(page, { enabled: false })

  await page.goto('/chat')

  await expect(page.getByRole('region', { name: 'Loading page' })).toBeVisible()
  await expect(page).toHaveURL(CHAT_URL)
  await expect(askAiLinks(page)).toHaveCount(0)

  await expect(page).toHaveURL(DASHBOARD_URL, { timeout: 10_000 })
  await expect(page.getByRole('link', { name: 'Money Checkup' }).first()).toBeVisible()
  // Wait for the delayed "off" answer to arrive, then confirm nothing changed.
  await flags.firstAnswer
  await expect(page).toHaveURL(DASHBOARD_URL)
  await expect(askAiLinks(page)).toHaveCount(0)
})

// PostHog's flags request FAILS (network error / ad blocker, or a 5xx from PostHog).
// A user who opens /chat directly in a fresh context should not sit on the "Loading page"
// fallback forever: within ~10s they should end up somewhere definite, either redirected
// to / or shown the chat. Each test records which outcome actually happens.
const FLAGS_FAILURE_WAIT_MS = 10_000
const loadingFallback = (page: Page) => page.getByRole('region', { name: 'Loading page' })

for (const failure of ['abort', 'server-error'] as const) {
  const label = failure === 'abort' ? 'network error (route.abort)' : 'HTTP 500'
  test(`flags request fails: ${label}, cold direct load of /chat does not stay on the loading fallback`, async ({
    page,
  }, testInfo) => {
    const flags = await mockAiAnalystFlag(page, { enabled: true, failure })

    await page.goto('/chat')
    await page.waitForTimeout(FLAGS_FAILURE_WAIT_MS)

    const url = new URL(page.url())
    const onFallback = await loadingFallback(page).isVisible()
    const onChat = await chatHeading(page).isVisible()
    const onDashboard = DASHBOARD_URL.test(page.url())
    const outcome = onFallback
      ? 'stuck on loading fallback'
      : onChat
        ? 'chat shown'
        : onDashboard
          ? 'redirected to /'
          : 'other'
    const summary = `${label}: outcome=${outcome}; url=${url.pathname}${url.search}; failedFlagsRequests=${flags.answered()}`
    console.log(summary)
    testInfo.annotations.push({ type: 'outcome', description: summary })

    // Every flags attempt failed, including posthog-js retries.
    expect(flags.answered()).toBeGreaterThan(0)
    await expect(loadingFallback(page), summary).toBeHidden()
    expect(onChat || (onDashboard && !onFallback), summary).toBe(true)
  })
}
