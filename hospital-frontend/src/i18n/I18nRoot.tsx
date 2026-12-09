import type { ReactNode } from 'react'
import { I18nProvider } from 'react-aria-components'
import { useI18n } from './useI18n'

export function I18nRoot({ children }: { children: ReactNode }) {
  const { locale } = useI18n()
  return <I18nProvider locale={locale}>{children}</I18nProvider>
}
