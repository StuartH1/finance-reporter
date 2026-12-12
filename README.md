# Finance Report Generator

A full-stack personal finance analysis app that converts raw bank statements into actionable insights, budgets, and next-best actions.

## What This Project Demonstrates

- Building and shipping a decoupled `FastAPI + React` product
- Parsing messy real-world data inputs (`CSV` and bank statement `PDF`)
- Producing decision-oriented outputs (P&L trends, budget checks, insights, action feed)
- Designing typed APIs and testable frontend/backend modules

## Core Features

- Statement upload via CSV or PDF
- Ledger normalization and categorization
- Monthly and yearly P&L reporting
- Spending visualization and transaction drill-down
- Budget editor and budget-vs-actual analysis
- Goal budgeting planner
- Subscription center workflow
- Insight panel and personalized next-best-action feed

## Architecture

```text
React + Vite (TypeScript)
  -> /api requests
FastAPI (Python)
  -> routers (upload, ledger, pnl, insights, actions, budget, goals, categories, subscriptions)
  -> sdk modules (parsing, categorization, analytics, recommendations)
In-memory session state (development profile)
```

## Tech Stack

- Frontend: React 19, TypeScript, Vite, TanStack Query, Recharts, Vitest, Biome
- Backend: FastAPI, Pandas, pdfplumber, Pydantic
- Tooling: pytest, Ruff, npm

## Quick Start

### Prerequisites

- Python `3.13+`
- Node.js `18+` and npm
- macOS/Linux shell (`bash` or `zsh`)

### One-time setup

From repo root:

```bash
# Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cd ..

# Frontend
cd frontend
npm install
cd ..
```

### Run the app

```bash
python3 run.py
```

Services:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`

## Usage Flow

1. Open `http://localhost:5173`
2. Upload one or more bank/credit-card statements (`.csv` or `.pdf`)
3. Accept the privacy notice (once per browser session)
4. Review Dashboard outputs:
   - P&L tables
   - Spending chart
   - Transaction list
   - Insights and recommended actions
5. Navigate to `Budget`, `Goals`, and `Subscriptions` for planning workflows

## Supported Input Formats

### CSV

The parser auto-detects common column names.

- Date: `Date`, `Posting Date`, `Transaction Date`, `Posted Date`
- Description: `Description`, `Merchant`, `Payee`, `Details`, `Memo`
- Amount: `Amount`, `Transaction Amount`, `Amt`
- Split amount columns are also supported (for example `Debit` + `Credit`)

### PDF

- Chase statements are supported by the current parser
- For non-Chase institutions, CSV export is the recommended path

## PostHog

Product analytics, session replay, and one feature flag. The app still runs if these variables are empty: capture becomes a no-op and nothing crashes.

Stuart needs his own PostHog project before any events show up. Create one at [PostHog](https://us.posthog.com/signup), open **Project settings**, and copy the **Project API key** (`phc_...`) and the ingestion host. US cloud is `https://us.i.posthog.com`. EU cloud is `https://eu.i.posthog.com`. Use the project key, not a personal API key.

Put the same project key in both apps. `python3 run.py` loads `backend/.env.local`. Vite loads `frontend/.env.local`.

```bash
# frontend/.env.local
VITE_POSTHOG_KEY=phc_your_project_key
VITE_POSTHOG_HOST=https://us.i.posthog.com
# Optional. Must match backend DEV_USER_ID when Cognito is off. Default: local-dev-user
VITE_DEV_USER_ID=local-dev-user

# backend/.env.local
POSTHOG_API_KEY=phc_your_project_key
POSTHOG_HOST=https://us.i.posthog.com
DEV_USER_ID=local-dev-user
```

Restart `python3 run.py` after saving those files.

The browser and the API use the same distinct id. With Cognito that is the user `sub` (email is set on the person when the ID token has one). `posthog.reset()` runs on sign-out. With auth disabled, both sides use `DEV_USER_ID` / `VITE_DEV_USER_ID`, which default to `local-dev-user`.

### Events

| Event | Where | Properties |
| --- | --- | --- |
| `user_signed_in` | Browser, on identify | `auth_mode` (`cognito` or `local`) |
| `statement_uploaded` | Browser, after a successful upload request | file, csv, pdf, success, failed, and transaction counts |
| `statement_processed` | API, when statement processing finishes | the same counts, no filenames or amounts |
| `report_viewed` | Browser, when the dashboard shows P&L or transactions | `report` (`pnl` or `transactions`) |
| `budget_saved` | Browser and API, when monthly targets are saved | `category_count` |
| `goal_created` | Browser, when a new goal is created | `category`, `priority`, `has_target_date`, `status` |

Pageviews (`$pageview`) fire on each React Router URL change, including SPA navigations. Autocapture is on. Dollar amounts and long digit runs are stripped from autocapture text before it is sent.

### Session replay masking

Replay is enabled in the SDK (`maskAllInputs: true`, and `startSessionRecording` so sampling does not drop the demo). In the PostHog project, turn on **Session replay** if recordings do not appear.

Network request headers and bodies are not recorded, so API payloads stay out of the replay.

Text is masked (shown as asterisks, layout kept) when an element has class `ph-mask` or attribute `data-ph-mask`. The recorder selector is `.ph-mask, [data-ph-mask]`. That covers:

- Dollar amounts and balances: dashboard KPIs, monthly checkup sentences, P&L figures, budget totals, goal progress and remaining, subscription prices and charge history, cash-flow totals, spending-chart totals
- Text that can contain account numbers: transaction descriptions, statement filenames, and the upload result filename
- Insight copy, action rationales, and Ask AI messages, which often repeat balances
- Every input, including budget, goal, and paycheck amount fields (`maskAllInputs`)

`ph-no-capture` is not used. That class would drop the element from the replay. Masking leaves the layout visible so you can confirm the amounts are unreadable.

### Feature flag

Flag key: `new-dashboard-widget`.

When the flag is on, the dashboard shows a "Monthly checkup tip" card with a link to Cash Flow. When the flag is off, PostHog has not loaded, or the key is unset, the card stays hidden.

### What to try in the PostHog UI

1. Open **Activity → Live events**. Load the app, upload a small CSV, open P&L and Transactions, and save a budget. Confirm `user_signed_in`, `$pageview`, `statement_uploaded`, `statement_processed`, `report_viewed`, and `budget_saved`. The browser and API events should share one distinct id.
2. Build a **Trends** insight on `statement_uploaded` or `report_viewed` (unique users, last 7 days).
3. Build a **Funnel**: `user_signed_in` → `statement_uploaded` → `report_viewed`.
4. Open **Session replay** and play a recording. Confirm dollar amounts, descriptions, filenames, and typed amounts are masked, while navigation labels stay readable.
5. Create a boolean feature flag named exactly `new-dashboard-widget`, turn it on, and reload the dashboard. The checkup tip card appears. Turn the flag off and reload. The card disappears.

## Quality Checks

```bash
# Backend lint + tests
cd backend && .venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pytest -q

# Frontend tests
cd frontend && npm test

# Frontend lint + typecheck
cd frontend && npm run lint && npm run typecheck
```

## Your own budget and categories

The files in `backend/data/` are generic examples safe to keep in a public repo. To use your own monthly targets or merchant keywords, add either file below. CSV files in that folder are gitignored:

- `backend/data/local/budget.csv`
- `backend/data/local/categories.csv`

Use the same columns as the examples (`category,monthly_budget` and `category,keywords`). The app reads a local file when it exists. Budget edits from the app are written to `backend/data/local/budget.csv`, so the shared example stays unchanged.

## Known Constraints

- Data/session state is in-memory in the backend process
- Restarting the backend clears uploaded session data
- PDF parsing is currently optimized for Chase statement layout
- Public demo analyst questions are capped per connecting client and by a daily paid-model limit (`DEMO_CLIENT_RATE_LIMIT`, `DEMO_CLIENT_RATE_WINDOW_SECONDS`, `DEMO_DAILY_MODEL_CAP`)

## Documentation

- Detailed technical docs: `DOCS.md`
- Feature tuning note: `docs/feature5-action-feed-tuning.md`

## Roadmap

- Persistent storage for multi-session history
- Expanded PDF parser coverage across institutions
- Deployable cloud environment with auth
- CI/CD and release automation

## Troubleshooting

- `python3.13: command not found`
  - Install Python 3.13, then recreate `backend/.venv`
- `ModuleNotFoundError` on backend startup
  - Re-activate venv and reinstall: `pip install -r backend/requirements.txt`
- Frontend fails to start
  - Reinstall dependencies: `cd frontend && npm install`
