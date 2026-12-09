import { useI18n } from '../i18n/useI18n'
import { Button } from './Button'
import styles from './Pager.module.css'

type Props = { page: number; pageSize: number; shown: number; hasNextPage: boolean; onPage: (page: number) => void; label: string }

export function Pager({ page, pageSize, shown, hasNextPage, onPage, label }: Props) {
  const { t } = useI18n()
  if (page === 1 && !hasNextPage) return null
  const first = (page - 1) * pageSize + 1
  const last = first + shown - 1
  return (
    <nav className={styles.pager} aria-label={label}>
      <span className={styles.range}>{hasNextPage ? t.common.rangeOpen(first, last) : t.common.rangeClosed(first, last)}</span>
      <div className={styles.buttons}>
        <Button size="sm" variant="secondary" icon="chevronLeft" isDisabled={page <= 1} onPress={() => onPage(page - 1)}>
          {t.common.previous}
        </Button>
        <Button size="sm" variant="secondary" iconAfter="chevronRight" isDisabled={!hasNextPage} onPress={() => onPage(page + 1)}>
          {t.common.next}
        </Button>
      </div>
    </nav>
  )
}
