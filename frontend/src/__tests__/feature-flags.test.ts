import { beforeEach, describe, expect, it, vi } from 'vitest'

const client = vi.hoisted(() => ({
  __loaded: true,
  isFeatureEnabled: vi.fn<() => boolean | undefined>(),
  onFeatureFlags: vi.fn<(listener: () => void) => () => void>(),
}))

vi.mock('posthog-js', () => ({ default: client }))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  client.__loaded = true
})

describe('feature flag store', () => {
  it('waits for flags, then notifies React when the flag changes and supports cleanup', async () => {
    const { featureFlagStore, FEATURE_FLAGS } = await import('../analytics/featureFlags')
    let notify = () => {}
    const unsubscribe = vi.fn()
    client.onFeatureFlags.mockImplementation((listener) => {
      notify = listener
      return unsubscribe
    })
    const listener = vi.fn()
    const cleanup = featureFlagStore.subscribe(listener)

    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBeUndefined()

    client.isFeatureEnabled.mockReturnValue(true)
    notify()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBe(true)

    client.isFeatureEnabled.mockReturnValue(false)
    notify()
    expect(listener).toHaveBeenCalledTimes(2)
    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBe(false)

    cleanup()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })

  it('treats a missing flag after a completed callback as disabled', async () => {
    const { featureFlagStore, FEATURE_FLAGS } = await import('../analytics/featureFlags')
    client.onFeatureFlags.mockImplementation((listener) => {
      listener()
      return () => {}
    })
    featureFlagStore.subscribe(() => {})
    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBe(false)
  })

  it('uses cached values immediately', async () => {
    const { featureFlagStore, FEATURE_FLAGS } = await import('../analytics/featureFlags')
    client.isFeatureEnabled.mockReturnValue(true)
    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBe(true)
  })

  it('stays disabled when PostHog is not initialized', async () => {
    const { featureFlagStore, FEATURE_FLAGS } = await import('../analytics/featureFlags')
    client.__loaded = false
    expect(featureFlagStore.isFeatureEnabled(FEATURE_FLAGS.aiAnalyst)).toBe(false)
    expect(client.isFeatureEnabled).not.toHaveBeenCalled()
  })
})
