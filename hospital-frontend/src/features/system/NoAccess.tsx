import { useDocumentTitle } from '../../app/documentTitle'
import { useSignOut } from '../../app/auth'
import { useI18n } from '../../i18n/useI18n'
import { Button } from '../../ui/Button'
import { Page, PageHeading } from '../../ui/PageHeading'
import { EmptyState } from '../../ui/States'

export function NoAccess() {
  const { t } = useI18n()
  const signOut = useSignOut()
  useDocumentTitle(t.system.noAccessTitle)
  return (
    <Page width="narrow">
      <PageHeading title={t.system.noAccessTitle} />
      <EmptyState
        icon="hourglass"
        title={t.system.noAccessLead}
        action={
          <Button variant="secondary" icon="signOut" onPress={signOut}>
            {t.shell.signOut}
          </Button>
        }
      >
        {t.system.noAccessText}
      </EmptyState>
    </Page>
  )
}
