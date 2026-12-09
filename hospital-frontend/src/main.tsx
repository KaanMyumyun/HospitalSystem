import '@fontsource-variable/sofia-sans/index.css'
import '@fontsource-variable/sofia-sans-condensed/index.css'
import './design/tokens.css'
import './design/base.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { removeLegacySession, restoreClinicTimeZone } from './api/client'
import { queryClient } from './app/queryClient'
import { router } from './app/router'
import { applyStoredTheme } from './app/theme'
import { I18nRoot } from './i18n/I18nRoot'
import { applyLanguage } from './i18n/language'

removeLegacySession()
restoreClinicTimeZone()
applyStoredTheme()
applyLanguage()

const reloadedAtKey = 'hospital-frontend-reloaded-for-update'
window.addEventListener('vite:preloadError', () => {
  try {
    const reloadedAt = Number(sessionStorage.getItem(reloadedAtKey))
    if (Date.now() - reloadedAt < 60_000) return
    sessionStorage.setItem(reloadedAtKey, String(Date.now()))
  } catch {
    return
  }
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nRoot>
        <RouterProvider router={router} />
      </I18nRoot>
    </QueryClientProvider>
  </StrictMode>,
)
