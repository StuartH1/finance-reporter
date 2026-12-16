import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/inter'
import '@fontsource-variable/sora'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { captureReactCaughtError, initPostHog } from './analytics/posthog'
import './styles/index.css'

initPostHog()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element not found.')
}

const root = createRoot(rootElement, {
  onCaughtError: captureReactCaughtError,
})

root.render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
