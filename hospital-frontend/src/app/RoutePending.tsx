import { Page } from '../ui/PageHeading'
import { Skeleton } from '../ui/States'

export function RoutePending() {
  return (
    <Page>
      <Skeleton lines={6} />
    </Page>
  )
}
