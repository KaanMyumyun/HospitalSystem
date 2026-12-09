import { useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { describeError } from '../i18n/errors'
import { useI18n } from '../i18n/useI18n'
import { Button } from '../ui/Button'
import { Page } from '../ui/PageHeading'
import { ErrorState } from '../ui/States'

function isChunkError(error: unknown) {
  return error instanceof Error && /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(error.message)
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const { t } = useI18n()
  const router = useRouter()
  if (isChunkError(error)) {
    return (
      <Page width="narrow">
        <ErrorState title={t.system.updateTitle} message={t.system.updateText} />
        <div>
          <Button variant="primary" icon="refresh" onPress={() => window.location.reload()}>
            {t.system.reload}
          </Button>
        </div>
      </Page>
    )
  }
  return (
    <Page width="narrow">
      <ErrorState
        title={t.system.crashTitle}
        message={describeError(error)}
        onRetry={() => {
          reset()
          void router.invalidate()
        }}
      />
    </Page>
  )
}
