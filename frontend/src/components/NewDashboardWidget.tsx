import { Link } from 'react-router-dom'
import { NEW_DASHBOARD_WIDGET_FLAG } from '../analytics/posthog'
import { useFeatureEnabled } from '../analytics/useFeatureEnabled'

/** Small dashboard card gated by the `new-dashboard-widget` feature flag. */
export default function NewDashboardWidget() {
  const enabled = useFeatureEnabled(NEW_DASHBOARD_WIDGET_FLAG, false)
  if (!enabled) return null

  return (
    <section
      className="card dashboard-flag-widget"
      data-testid="new-dashboard-widget"
      aria-label="Monthly checkup tip"
    >
      <div className="dashboard-section-kicker">New</div>
      <h2>Monthly checkup tip</h2>
      <p>
        Cash Flow shows where this period went. This card is visible because the{' '}
        <code>new-dashboard-widget</code> feature flag is on.
      </p>
      <Link to="/cash-flow" className="ghost-button">
        Open Cash Flow
      </Link>
    </section>
  )
}
