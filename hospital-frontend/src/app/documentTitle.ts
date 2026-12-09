import { useEffect } from 'react'
import { useI18n } from '../i18n/useI18n'

export function useDocumentTitle(title: string | null | undefined) {
  const { t } = useI18n()
  useEffect(() => {
    document.title = title ? `${title} · ${t.app.name}` : t.app.name
  }, [title, t])
}
