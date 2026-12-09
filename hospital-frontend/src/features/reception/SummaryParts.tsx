import { useI18n } from '../../i18n/useI18n'
import { StatusTag } from '../../ui/Signage'
import styles from './Reception.module.css'

export function SummaryMeter({ booked, open }: { booked: number; open: number }) {
  const { t } = useI18n()
  const total = open + booked
  const full = total === 0 ? 0 : Math.round((booked / total) * 100)
  return (
    <div className={styles.meterBlock}>
      <div className={styles.meterHead}>
        <span>{t.summary.booked(booked)}</span>
        <span>{t.summary.open(open)}</span>
      </div>
      <div className={styles.meter} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={full} aria-label={t.summary.full(full)}>
        <span className={styles.meterFill} style={{ width: `${full}%` }} />
      </div>
      <span className={styles.muted}>{t.summary.full(full)}</span>
    </div>
  )
}

export function SlotKey() {
  const { t } = useI18n()
  return (
    <div className={styles.legend}>
      <span className={styles.signLabel}>{t.summary.key}</span>
      <ul className={styles.legendList}>
        <li>
          <span className={styles.legendSwatch} data-kind="open" aria-hidden="true" />
          {t.summary.legendOpen}
        </li>
        <li>
          <span className={styles.legendSwatch} data-kind="booked" aria-hidden="true" />
          {t.status.booked}
        </li>
        <li>
          <StatusTag status="notMarked" size="sm" />
        </li>
        <li>
          <StatusTag status="seen" size="sm" />
        </li>
        <li>
          <StatusTag status="noShow" size="sm" />
        </li>
        <li>
          <span className={styles.legendSwatch} data-kind="break" aria-hidden="true" />
          {t.summary.legendBreak}
        </li>
      </ul>
    </div>
  )
}
