import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tailwind.css'
import { env } from './env'
import { AppProviders } from './providers/AppProviders'
import { AppRoot } from './pages/AppRoot'
import { SetupPage } from './pages/SetupPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {env.privyAppId ? (
      <AppProviders privyAppId={env.privyAppId}>
        <AppRoot />
      </AppProviders>
    ) : (
      <SetupPage />
    )}
  </StrictMode>,
)
