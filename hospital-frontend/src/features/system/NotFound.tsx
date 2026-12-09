import { useDocumentTitle } from '../../app/documentTitle'
import { homeOf } from '../../app/roles'
import { useSession } from '../../data/session'
import { useI18n } from '../../i18n/useI18n'
import { LinkButton } from '../../ui/Button'
import { Page, PageHeading } from '../../ui/PageHeading'
import { EmptyState } from '../../ui/States'

export function NotFound() {
  const { t } = useI18n()
  const session = useSession()
  useDocumentTitle(t.system.notFoundTitle)
  return (
    <Page width="narrow">
      <PageHeading title={t.system.notFoundTitle} />
      <EmptyState
        icon="door"
        title={t.system.notFoundLead}
        action={
          <LinkButton href={{ to: homeOf(session?.role) }} variant="primary" icon="arrowLeft">
            {t.system.goHome}
          </LinkButton>
        }
      >
        {t.system.notFoundText}
      </EmptyState>
    </Page>
  )
}
