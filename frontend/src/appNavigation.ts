import { FEATURE_FLAGS, type FeatureFlagKey } from './analytics/featureFlags'

export type AppNavItem = {
  to: string
  label: string
  icon: 'dashboard' | 'cashflow' | 'budget' | 'goals' | 'subscriptions' | 'chat'
  // Hidden unless this feature flag is on.
  requiresFlag?: FeatureFlagKey
}

export type AppNavGroup = {
  label: string | null
  items: AppNavItem[]
}

const navGroups: AppNavGroup[] = [
  {
    label: 'Review',
    items: [
      { to: '/', label: 'Money Checkup', icon: 'dashboard' },
      { to: '/cash-flow', label: 'Cash Flow', icon: 'cashflow' },
      { to: '/subscriptions', label: 'Subscriptions', icon: 'subscriptions' },
    ],
  },
  {
    label: 'Plan',
    items: [
      { to: '/budget', label: 'Budget', icon: 'budget' },
      { to: '/goals', label: 'Goals', icon: 'goals' },
    ],
  },
  {
    label: null,
    items: [{ to: '/chat', label: 'Ask AI', icon: 'chat', requiresFlag: FEATURE_FLAGS.aiAnalyst }],
  },
]

type IsFlagEnabled = (key: FeatureFlagKey) => boolean

const allFlagsEnabled: IsFlagEnabled = () => true

export function getNavGroups(isFlagEnabled: IsFlagEnabled = allFlagsEnabled): AppNavGroup[] {
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.requiresFlag || isFlagEnabled(item.requiresFlag)),
    }))
    .filter((group) => group.items.length > 0)
}

export function getNavItems(isFlagEnabled: IsFlagEnabled = allFlagsEnabled): AppNavItem[] {
  return getNavGroups(isFlagEnabled).flatMap((group) => group.items)
}
